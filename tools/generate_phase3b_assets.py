"""Generate & preview Phase 3B sprites (Shared Trunk, Parcels, 10 Christmas Home Decors).

Usage:
  python tools/generate_phase3b_assets.py --preview   # Render preview board ONLY (no repo PNG writes)
  python tools/generate_phase3b_assets.py --write     # Write approved PNGs to frontend/public/art-v2/home/
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont

from phase3b_sprites_a import (
    build_gift_pile,
    build_parcel_kraft_red,
    build_parcel_pine_gold,
    build_reindeer_lamp,
    build_warehouse_chest,
    build_xmas_tree,
)
from phase3b_sprites_b import (
    build_candy_cane_basket,
    build_gingerbread_stand,
    build_holly_wreath,
    build_nutcracker,
    build_snowglobe_stand,
    build_stockings_garland,
    build_tartan_mat,
)

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "frontend" / "public" / "art-v2"
HOME_DIR = ART_DIR / "home"
ARTIFACT_BOARD = Path(
    r"C:\Users\61494\.gemini\antigravity\brain\f139a10a-85ec-4e4a-99de-e33e14e1f5bb\phase3b_decor_preview_board.png"
)

FORBIDDEN_RGB = {(0, 0, 0), (74, 59, 85)}

SPRITE_SPECS: list[tuple[str, str, callable]] = [
    ("home-warehouse-chest.png", "共享储物箱 (32x24)", build_warehouse_chest),
    ("parcel-kraft-red.png", "红缎带快递盒 (20x18)", build_parcel_kraft_red),
    ("parcel-pine-gold.png", "松绿金带礼箱 (22x20)", build_parcel_pine_gold),
    ("decor-xmas-tree.png", "星光圣诞松树 (36x52)", build_xmas_tree),
    ("decor-gift-pile.png", "缎带礼盒堆 (28x22)", build_gift_pile),
    ("decor-reindeer-lamp.png", "暖光木雕驯鹿 (24x28)", build_reindeer_lamp),
    ("decor-nutcracker.png", "胡桃夹子卫兵 (16x30)", build_nutcracker),
    ("decor-gingerbread-stand.png", "姜饼小屋茶几 (24x28)", build_gingerbread_stand),
    ("decor-snowglobe-stand.png", "雪花水晶球座 (18x24)", build_snowglobe_stand),
    ("decor-candy-cane-basket.png", "拐杖糖松枝篮 (20x22)", build_candy_cane_basket),
    ("decor-tartan-mat.png", "冬日格子门垫 (36x20)", build_tartan_mat),
    ("decor-holly-wreath.png", "冬青铃铛花环 (22x22)", build_holly_wreath),
    ("decor-stockings-garland.png", "壁炉圣诞袜挂饰 (46x18)", build_stockings_garland),
]


def validate_sprite(name: str, im: Image.Image) -> None:
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a not in (0, 255):
                raise ValueError(f"{name} ({x},{y}) non-binary alpha={a}")
            if a == 255 and (r, g, b) in FORBIDDEN_RGB:
                raise ValueError(f"{name} ({x},{y}) forbidden color={(r, g, b)}")


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        REPO_ROOT / "frontend" / "public" / "fonts" / "ark-pixel-12px-proportional-zh_cn.ttf",
        Path(r"C:\Windows\Fonts\msyh.ttc"),
    ]
    for path in candidates:
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def compose_living_room(sprites: dict[str, Image.Image], night: bool) -> Image.Image:
    """Composite real home-atlas living room + 3B trunk, parcel, and all 10 decors."""
    atlas = Image.open(ART_DIR / "home-atlas.png").convert("RGBA")
    atlas_meta = json.loads((ART_DIR / "home-atlas.json").read_text(encoding="utf-8"))["frames"]
    room_tmj = json.loads((ART_DIR / "home-room.tmj").read_text(encoding="utf-8"))

    # Collect (depth, x, y, image)
    draw_list: list[tuple[float, int, int, Image.Image]] = []
    for layer in room_tmj["layers"]:
        if layer.get("type") != "imagelayer":
            continue
        props = {p["name"]: p["value"] for p in layer.get("properties", [])}
        frame_key = f'{props["atlasFrame"]}-day'
        f = atlas_meta[frame_key]["frame"]
        crop = atlas.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        x = int(layer.get("x", 0) + layer.get("offsetx", 0))
        y = int(layer.get("y", 0) + layer.get("offsety", 0))
        draw_list.append((float(props["depth"]), x, y, crop))

    # Existing permanent home props
    for fn, x, y, depth in (
        ("home-wall-calendar.png", 202, 43, 3.5),
        ("home-attic-ladder.png", 113, 17, 3.5),
        ("home-wardrobe.png", 276, 144, 186.0),
    ):
        p = HOME_DIR / fn
        if p.exists():
            draw_list.append((depth, x, y, Image.open(p).convert("RGBA")))

    # Bear & Yearning in Christmas sweaters standing on clear floor enjoying the room
    bear_p = Image.open(ART_DIR / "characters" / "bear-christmas.png").convert("RGBA")
    her_p = Image.open(ART_DIR / "characters" / "her-christmas.png").convert("RGBA")
    draw_list.append((146.0, 132, 116, bear_p))
    draw_list.append((148.0, 164, 118, her_p))

    # Tailored per-item contact/drop shadow specs (mirrored identically in Phaser runtime!)
    # (filename, x, y, depth, shadow_kind, ox, oy, sw, sh, alpha)
    def add_with_shadow(fn: str, x: int, y: int, depth: float, kind: str, ox: int, oy: int, sw: int, sh: int, alpha: int) -> None:
        if kind != "none":
            sh_im = Image.new("RGBA", (320, 240), (0, 0, 0, 0))
            sd = ImageDraw.Draw(sh_im)
            col = (59, 33, 23, alpha)  # #3b2117 oak shadow
            if kind == "ellipse":
                sd.ellipse((x + ox, y + oy, x + ox + sw, y + oy + sh), fill=col)
            elif kind == "rect":
                sd.rounded_rectangle((x + ox, y + oy, x + ox + sw, y + oy + sh), radius=2, fill=col)
            elif kind == "wall":
                # Subtle silhouette drop shadow shifted (+1, +2) onto wall
                src = sprites[fn]
                sil = Image.new("RGBA", src.size, (0, 0, 0, 0))
                spx, dpx = src.load(), sil.load()
                for yy in range(src.height):
                    for xx in range(src.width):
                        if spx[xx, yy][3] == 255:
                            dpx[xx, yy] = col
                sh_im.paste(sil, (x + ox, y + oy), sil)
            sh_depth = 1.6 if kind in ("ellipse", "rect") and depth > 10 else (depth - 0.1)
            draw_list.append((sh_depth, 0, 0, sh_im))
        draw_list.append((depth, x, y, sprites[fn]))

    # New 3B permanent storage trunk (bottom-left) + incoming entryway parcel (near door)
    add_with_shadow("home-warehouse-chest.png", 24, 186, 210.0, "rect", 2, 20, 29, 6, 76)
    add_with_shadow("parcel-kraft-red.png", 238, 200, 218.0, "rect", 2, 14, 17, 5, 72)

    # Sample arrangement of all 10 Christmas decor items on 8px grid (with grounded shadows!)
    sample_placements = [
        ("decor-tartan-mat.png", 40, 128, 4.5, "rect", 3, 3, 30, 16, 36),
        ("decor-holly-wreath.png", 154, 30, 3.8, "wall", 1, 2, 0, 0, 52),
        ("decor-stockings-garland.png", 49, 60, 117.5, "wall", 1, 2, 0, 0, 56),
        ("decor-xmas-tree.png", 24, 116, 168.0, "ellipse", 3, 44, 31, 9, 76),
        ("decor-gift-pile.png", 58, 150, 172.0, "rect", 2, 17, 25, 6, 72),
        ("decor-nutcracker.png", 98, 108, 138.0, "ellipse", 2, 26, 13, 5, 72),
        ("decor-reindeer-lamp.png", 216, 118, 146.0, "ellipse", 5, 23, 17, 5, 72),
        ("decor-gingerbread-stand.png", 244, 120, 148.0, "ellipse", 3, 24, 19, 5, 72),
        ("decor-snowglobe-stand.png", 76, 188, 212.0, "ellipse", 4, 21, 11, 4, 70),
        ("decor-candy-cane-basket.png", 212, 184, 206.0, "ellipse", 3, 18, 15, 5, 72),
    ]
    for fn, x, y, depth, kind, ox, oy, sw, sh, alpha in sample_placements:
        add_with_shadow(fn, x, y, depth, kind, ox, oy, sw, sh, alpha)

    draw_list.sort(key=lambda item: item[0])
    room = Image.new("RGBA", (320, 240), (43, 27, 69, 255))
    for _, x, y, im in draw_list:
        room.alpha_composite(im, (x, y))

    if not night:
        return room

    # Cozy evening atmosphere preview (warm dusk multiply + soft candle/tree glow pools)
    tint = Image.new("RGB", (320, 240), (148, 134, 174))
    darkened = ImageChops.multiply(room.convert("RGB"), tint)
    glow = Image.new("RGB", (320, 240), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for gx, gy, rad, rgb in (
        (42, 136, 40, (92, 66, 30)),    # Christmas tree lights & star
        (72, 86, 46, (104, 62, 28)),    # Fireplace hearth
        (224, 134, 24, (78, 52, 22)),   # Reindeer lantern
        (256, 134, 20, (70, 48, 20)),   # Gingerbread windows
    ):
        for r in range(rad, 0, -4):
            f = (1.0 - r / rad) ** 1.4
            col = (int(rgb[0] * f), int(rgb[1] * f), int(rgb[2] * f))
            gd.ellipse((gx - r, gy - r, gx + r, gy + r), fill=col)
    lit = ImageChops.add(darkened, glow)
    return lit.convert("RGBA")


def render_preview_board(sprites: dict[str, Image.Image]) -> None:
    font_title = load_font(22)
    font_sub = load_font(14)
    font_lbl = load_font(12)

    board_w, board_h = 1384, 1080
    board = Image.new("RGBA", (board_w, board_h), (46, 31, 23, 255))
    draw = ImageDraw.Draw(board)

    # Header bar
    draw.rectangle((16, 16, board_w - 16, 66), fill=(70, 42, 29, 255), outline=(186, 137, 53, 255), width=2)
    draw.text((32, 26), "I-land 阶段 3B 像素美术预览板 · 共享储物箱 / 圣诞快递盒 / 10 款客厅圣诞装饰 (4x 特写 + 昼夜实景)", fill=(253, 246, 233, 255), font=font_title)

    # Top grid: 13 sprites in 2 rows (7 on row 1, 6 on row 2)
    cols = 7
    card_w, card_h = 182, 212
    x_start, y_start = 24, 84
    gap = 10
    for idx, (fn, label, _) in enumerate(SPRITE_SPECS):
        r, c = divmod(idx, cols)
        cx = x_start + c * (card_w + gap)
        cy = y_start + r * (card_h + gap)
        draw.rectangle((cx, cy, cx + card_w, cy + card_h), fill=(243, 229, 199, 255), outline=(110, 69, 41, 255), width=2)
        im = sprites[fn]
        scale = 3 if (im.width * 4 > card_w - 16 or im.height * 4 > card_h - 46) else 4
        zoom = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
        px = cx + (card_w - zoom.width) // 2
        py = cy + 12 + ((card_h - 46) - zoom.height) // 2
        board.paste(zoom, (px, py), zoom)
        draw.rectangle((cx + 2, cy + card_h - 30, cx + card_w - 2, cy + card_h - 2), fill=(70, 42, 29, 255))
        draw.text((cx + 8, cy + card_h - 24), f"{label} ({scale}x)", fill=(253, 246, 233, 255), font=font_lbl)

    # Bottom row: Real Living Room Daytime & Cozy Night 2x composites
    day_room = compose_living_room(sprites, night=False).resize((640, 480), Image.Resampling.NEAREST)
    night_room = compose_living_room(sprites, night=True).resize((640, 480), Image.Resampling.NEAREST)

    y_room = 556
    for rx, title, img in (
        (32, "实景合成 · 白天客厅 (2x · 储物箱左下 + 门口待签快递 + 10 款装饰自由摆放示例)", day_room),
        (712, "实景合成 · 暖夜客厅 (2x · 圣诞树星光 / 驯鹿提灯 / 姜饼屋暖窗氛围)", night_room),
    ):
        draw.rectangle((rx - 2, y_room - 28, rx + 642, y_room + 482), fill=(70, 42, 29, 255), outline=(186, 137, 53, 255), width=2)
        draw.text((rx + 8, y_room - 22), title, fill=(255, 242, 184, 255), font=font_sub)
        board.paste(img, (rx, y_room), img)

    ARTIFACT_BOARD.parent.mkdir(parents=True, exist_ok=True)
    board.save(ARTIFACT_BOARD)
    print(f"PREVIEW_SAVED: {ARTIFACT_BOARD}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true", help="Write approved PNGs into frontend/public/art-v2/home/")
    args = parser.parse_args()

    sprites: dict[str, Image.Image] = {}
    for fn, _, builder in SPRITE_SPECS:
        im = builder()
        validate_sprite(fn, im)
        sprites[fn] = im

    render_preview_board(sprites)

    if args.write:
        HOME_DIR.mkdir(parents=True, exist_ok=True)
        for fn, im in sprites.items():
            out = HOME_DIR / fn
            im.save(out)
        print(f"WROTE_{len(sprites)}_SPRITES_TO: {HOME_DIR}")


if __name__ == "__main__":
    main()
