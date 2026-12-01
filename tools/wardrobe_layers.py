"""Layered 16-bit Stardew paper-doll pixel definitions for Yearning (Option B) & Bear.

Four outfits supported on zero-conflict base dolls:
  - default:    Yearning Cream Puff Cardigan + Caramel Skirt / Classic Ice Bear
  - summer_cat: Yearning Sage-Green Black-Cat Tee + Vintage Jeans / Bear Sage Paw Tee
  - winter:     Yearning Oat Wool Coat + Berry Scarf / Bear Camel Toggle Coat + Plaid Scarf
  - christmas:  Yearning Pine Fair-Isle Sweater + Berry Skirt + Holly Clip / Bear Red Star Sweater + Mini Santa Hat

Strict PIXEL_ART_BIBLE compliance: 0 #000000, 0 #4a3b55, pure binary alpha (0/255).
"""
from __future__ import annotations

from PIL import Image, ImageDraw


def hex_rgba(h: str) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def make_pal(raw: dict[str, str]) -> dict[str, tuple[int, int, int, int]]:
    out = {}
    for k, v in raw.items():
        if v.lower() in ("#000000", "#4a3b55"):
            raise ValueError(f"Forbidden color {v} ({k})")
        out[k] = hex_rgba(v)
    return out


def sym(left_pad: int, s: str) -> str:
    r = "." * left_pad + s
    if len(r) > 32:
        raise ValueError(f"Row len {len(r)} > 32: {r}")
    return r + "." * (32 - len(r))


def paint(rows: list[str], pal: dict[str, tuple[int, int, int, int]]) -> Image.Image:
    h, w = len(rows), len(rows[0])
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(rows):
        if len(row) != w:
            raise ValueError(f"Row {y} len {len(row)} != {w}")
        for x, ch in enumerate(row):
            if ch not in (".", " "):
                px[x, y] = pal[ch]
    return im


def comp(*imgs: Image.Image) -> Image.Image:
    base = Image.new("RGBA", imgs[0].size, (0, 0, 0, 0))
    for im in imgs:
        base.alpha_composite(im)
    return base


HER_PAL = make_pal({
    "O": "#20222e", "o": "#52352c",
    "S": "#ffefe2", "s": "#fbd7c0", "d": "#e6ae92", "c": "#c9876e", "p": "#f4979e",
    "E": "#20222e", "e": "#57322a", "a": "#8f5845",
    "0": "#231d26", "1": "#312630", "2": "#483842", "3": "#6c5560", "4": "#997d87",
    # Base slip
    "u": "#fbf4ea", "U": "#eadcc9", "v": "#cbb499", "K": "#8f6f5b", "k": "#5a4236",
    # Default: Cream Cardigan + Caramel Skirt
    "C": "#fff9f0", "g": "#f0e1cb", "G": "#d1ba9c",
    "R": "#df9664", "r": "#c47447", "z": "#8f4b2c", "x": "#d96a78",
    "n": "#faf4ec", "M": "#8a5038", "m": "#573022",
    # Summer Cat: Light Sage Tee + Black Cat + Vintage Denim + White Sneakers
    "A": "#a9d678", "h": "#84b856", "H": "#5c8c3a",
    "D": "#5e8ec4", "i": "#436ea3", "I": "#2f4e78",
    "V": "#d9e1e8",  # sneaker sole
    # Winter: Oat Wool Coat + Berry Scarf & Mittens + Espresso Boots
    "T": "#f2e2ca", "t": "#d9bfa0", "l": "#a88b6b",
    "F": "#ed787c", "f": "#c94952", "j": "#8c2c37",
    "B": "#7d533d", "b": "#4d2f23",
    # Christmas: Pine Fair-Isle Sweater + Berry Skirt + Snow Trim + Holly Clip
    "P": "#6da665", "q": "#467a4b", "y": "#2b5234",
    "Y": "#f7d47c", "W": "#fff7eb", "w": "#e3d6c8",
})

BEAR_PAL = make_pal({
    "O": "#3b2117", "c": "#52352c",
    "F": "#ed787c", "f": "#c94952", "j": "#8c2c37", "Y": "#f7d47c",
    "T": "#d8a46c", "t": "#b57c48", "l": "#80522b",
    "W": "#fff7eb", "w": "#dce3e8",
    "P": "#6da665", "q": "#467a4b",
    "A": "#a9d678", "h": "#84b856", "H": "#5c8c3a",
})

# --- YEARNING BASE DOLL & HAIR (Option B) ---
HER_BODY_F = [
    *[sym(0, "") for _ in range(8)],
    sym(12, "Sssssssd"), sym(12, "Sssssssd"), sym(12, "Sssssssd"), sym(12, "Sssssssd"),
    sym(12, "Sssssssd"), sym(12, "dssssssd"), sym(13, "cssssc"), sym(14, "cddc"),
    sym(12, "OsSsssdO"), sym(11, "OsduUUvdsO"), sym(11, "OsduUUvddO"), sym(11, "OsdvUUvddO"),
    sym(11, "OdduUUvddO"), sym(12, "OuUUUUvO"), sym(12, "OuUUUvvO"), sym(12, "OUUUvvvO"),
    sym(12, "OvvvvvvO"), sym(13, "OsddsO"), sym(13, "OsddsO"), sym(13, "OddcdO"),
    sym(13, "OKdkKO"), sym(13, "OkOOkO"), sym(0, ""), sym(0, ""),
]
HER_BODY_B = [
    *[sym(0, "") for _ in range(15)],
    sym(14, "cddc"), sym(12, "OddddddO"), sym(11, "OddvUUvddO"), sym(11, "OddvUUvddO"),
    sym(11, "OddvUUvddO"), sym(11, "OddvUUvddO"), sym(12, "OUUUUvvO"), sym(12, "OUUUvvvO"),
    sym(12, "OUUvvvvO"), sym(12, "OvvvvvvO"), sym(13, "OddcdO"), sym(13, "OddcdO"),
    sym(13, "OddcdO"), sym(13, "OKdkKO"), sym(13, "OkOOkO"), sym(0, ""), sym(0, ""),
]
HER_BODY_R = [
    *[sym(0, "") for _ in range(8)],
    sym(13, "ssssssS"), sym(13, "ssssssS"), sym(13, "ssssssS"), sym(13, "sssssssS"),
    sym(13, "dssssss"), sym(13, "ddsssss"), sym(14, "csssc"), sym(14, "cddc"),
    sym(13, "OsSssdO"), sym(13, "OuUsUdO"), sym(13, "OuUsUvO"), sym(13, "OUUsUvO"),
    sym(13, "OUUdUvO"), sym(12, "OuUUUUvO"), sym(12, "OuUUUvvO"), sym(12, "OUUUvvvO"),
    sym(12, "OvvvvvvO"), sym(14, "Ossdo"), sym(14, "Osddo"), sym(14, "Odddo"),
    sym(14, "OKKKO"), sym(14, "OkkkO"), sym(0, ""), sym(0, ""),
]
HER_BH_F = [
    *[sym(0, "") for _ in range(3)],
    sym(12, "00000000"), sym(10, "001233322100"), sym(9, "01234433432110"),
    sym(9, "01222222222210"), sym(9, "01211111111210"), sym(9, "012........210"),
    sym(9, "012........210"), sym(9, "012........210"), sym(9, "012........210"),
    sym(9, "012........210"), sym(9, "0122......2210"), sym(9, "01231....13210"),
    sym(8, "012321....123210"), sym(8, "012210....012210"), sym(9, "012310..013210"),
    sym(9, "01220....02210"), sym(9, "01210....01210"), sym(10, "0110....0110"),
    sym(11, "0........0"), *[sym(0, "") for _ in range(10)],
]
HER_FF_F = [
    *[sym(0, "") for _ in range(6)],
    sym(10, "123443343221"), sym(10, "122212322221"), sym(10, "121..1211211"),
    sym(10, "11d..dd.dd11"), sym(10, "11........11"), sym(10, "11.EE..EE.11"),
    sym(10, "11pea..aep11"), sym(10, "11........11"), sym(11, "01......10"),
    *[sym(0, "") for _ in range(17)],
]
HER_BH_R = [
    *[sym(0, "") for _ in range(3)],
    sym(12, "0000000"), sym(10, "0012332210"), sym(9, "01234433210"),
    sym(9, "01222222210"), sym(9, "01221112210"), sym(9, "0121111210"),
    sym(9, "01211110"), sym(9, "0122110"), sym(9, "012310"), sym(8, "0123210"),
    sym(8, "0122210"), sym(8, "0122110"), sym(9, "012210"), sym(8, "012320"),
    sym(8, "012210"), sym(9, "01210"), sym(9, "0110"), sym(10, "00"),
    *[sym(0, "") for _ in range(11)],
]
HER_FF_R = [
    *[sym(0, "") for _ in range(6)],
    sym(12, "23443210"), sym(13, "22123210"), sym(14, "121.120"), sym(14, "11d.d0"),
    sym(14, "11..."), sym(14, "11.EE"), sym(14, "11pea"), sym(14, "11..."),
    sym(14, "01"), *[sym(0, "") for _ in range(17)],
]
HER_BV_H = [
    *[sym(0, "") for _ in range(3)],
    sym(12, "00000000"), sym(10, "001233322100"), sym(9, "01234433432110"),
    sym(9, "01222222222210"), sym(9, "01212222221210"), sym(9, "01212222221210"),
    sym(9, "01221222212210"), sym(9, "01232222223210"), sym(9, "01222111122210"),
    sym(9, "01221222212210"), sym(8, "0123222222223210"), sym(8, "0122212222122210"),
    sym(8, "0122112222112210"), sym(8, "0123212222123210"), sym(8, "0122111221112210"),
    sym(9, "01122122122110"), sym(9, "01121111112110"), sym(10, "011012210110"),
    sym(11, "00.0110.00"), *[sym(0, "") for _ in range(10)],
]

# --- YEARNING 4 OUTFITS (Front / Right / Back) ---
HER_OUTFITS = {
    "default": {
        "F": [*[sym(0, "") for _ in range(16)], sym(12, "OCsxsgGO"), sym(11, "OCgCCggGCO"),
              sym(11, "OgGCgggGgO"), sym(11, "OGGRrrzGGO"), sym(11, "OsGRrRzGdO"),
              sym(11, "OORrRrRzOO"), sym(11, "ORRrRrRzrO"), sym(11, "ORrrRrrzzO"),
              sym(11, "OzzzzzzzzO"), sym(13, "OsddsO"), sym(13, "OsddsO"), sym(13, "OnddnO"),
              sym(13, "OMdmMO"), sym(13, "OmOOmO"), sym(0, ""), sym(0, "")],
        "R": [*[sym(0, "") for _ in range(16)], sym(13, "OCssgGO"), sym(13, "OCgCgGO"),
              sym(13, "OgGCgGO"), sym(13, "OGGRrzO"), sym(13, "ORGsRzO"), sym(12, "ORrRrRzO"),
              sym(12, "ORRrRzrO"), sym(12, "OrrRrzzO"), sym(12, "OzzzzzzO"), sym(14, "Ossdo"),
              sym(14, "Osddo"), sym(14, "Onndo"), sym(14, "OMMMO"), sym(14, "OmmmO"),
              sym(0, ""), sym(0, "")],
        "B": [*[sym(0, "") for _ in range(16)], sym(12, "OgGGGGGO"), sym(11, "OgGgggGGgO"),
              sym(11, "OgGggGGGgO"), sym(11, "OGGRrrzGGO"), sym(11, "OdGRrrzGdO"),
              sym(11, "OORrRrRzOO"), sym(11, "ORrRrRzzrO"), sym(11, "OrrRrrzzzO"),
              sym(11, "OzzzzzzzzO"), sym(13, "OddcdO"), sym(13, "OddcdO"), sym(13, "OnddnO"),
              sym(13, "OMdmMO"), sym(13, "OmOOmO"), sym(0, ""), sym(0, "")],
    },
    "summer_cat": {
        "F": [*[sym(0, "") for _ in range(16)], sym(12, "OAsSsAhO"), sym(11, "OAhOAAOAhO"),
              sym(11, "OsHOOOOHdO"), sym(11, "OsHOYOYHdO"), sym(11, "OsHhhhhHdO"),
              sym(12, "OIIiDDiO"), sym(12, "ODDiDDiO"), sym(12, "ODiiIDiO"),
              sym(12, "ODiOODiO"), sym(12, "ODiOODiO"), sym(12, "OiiOOiiO"),
              sym(12, "OWWOOWWO"), sym(12, "OVVOOVVO"), sym(13, "OoOOoO"),
              sym(0, ""), sym(0, "")],
        "R": [*[sym(0, "") for _ in range(16)], sym(13, "OAsSAhO"), sym(13, "OAhAAhO"),
              sym(13, "OAsAAHO"), sym(13, "OAdAhHO"), sym(13, "OAdHhHO"),
              sym(13, "ODDiDiO"), sym(13, "ODDiDiO"), sym(13, "ODiiIiO"),
              sym(13, "ODiiIiO"), sym(13, "OiiiIiO"), sym(13, "OiiIIO"),
              sym(13, "OWWWWO"), sym(13, "OVVVVO"), sym(14, "OoooO"),
              sym(0, ""), sym(0, "")],
        "B": [*[sym(0, "") for _ in range(16)], sym(12, "OAhhhhHO"), sym(11, "OAhAhhhhhO"),
              sym(11, "OdHhhhhHdO"), sym(11, "OdHhhhhHdO"), sym(11, "OdHHHHHHdO"),
              sym(12, "OIIiDDiO"), sym(12, "ODiiDDiO"), sym(12, "ODiiIDiO"),
              sym(12, "ODiOODiO"), sym(12, "ODiOODiO"), sym(12, "OiiOOiiO"),
              sym(12, "OWWOOWWO"), sym(12, "OVVOOVVO"), sym(13, "OoOOoO"),
              sym(0, ""), sym(0, "")],
    },
    "winter": {
        "F": [*[sym(0, "") for _ in range(15)], sym(12, "OFFffjfO"), sym(12, "OFfjjffO"),
              sym(11, "OTlTffjTlO"), sym(11, "OtlTfjtltO"), sym(11, "OllTjjlllO"),
              sym(11, "OflTttlflO"), sym(11, "OOTtTtlTOO"), sym(11, "OTttTttllO"),
              sym(11, "OtttTttllO"), sym(11, "OllllllllO"), sym(13, "OnddnO"),
              sym(13, "OBdbBO"), sym(13, "OBdbBO"), sym(13, "OBbbBO"), sym(13, "ObOObO"),
              sym(0, ""), sym(0, "")],
        "R": [*[sym(0, "") for _ in range(15)], sym(13, "OFffjfO"), sym(13, "OfjjffO"),
              sym(13, "OTlTfjO"), sym(13, "OtlTtlO"), sym(13, "OllTtlO"), sym(13, "OtlfllO"),
              sym(12, "OTtTttlO"), sym(12, "OTttTtlO"), sym(12, "OtttTllO"), sym(12, "OllllllO"),
              sym(14, "Onndo"), sym(14, "OBBbo"), sym(14, "OBBbo"), sym(14, "OBBBb"),
              sym(14, "ObbbO"), sym(0, ""), sym(0, "")],
        "B": [*[sym(0, "") for _ in range(15)], sym(12, "OFffffjO"), sym(12, "OfjjjjfO"),
              sym(11, "OTlTttTtlO"), sym(11, "OtlTttTllO"), sym(11, "OllttttllO"),
              sym(11, "OflttttflO"), sym(11, "OOTtttlTOO"), sym(11, "OTttTttllO"),
              sym(11, "OttttttllO"), sym(11, "OllllllllO"), sym(13, "OnddnO"),
              sym(13, "OBdbBO"), sym(13, "OBdbBO"), sym(13, "OBbbBO"), sym(13, "ObOObO"),
              sym(0, ""), sym(0, "")],
    },
    "christmas": {
        "F": [*[sym(0, "") for _ in range(15)], sym(13, "OWWWwO"), sym(12, "OPPWYqqO"),
              sym(11, "OPqPqYPqqO"), sym(11, "OqqPyWWyqO"), sym(11, "OWyPqqqyWO"),
              sym(11, "OsOFfFfOdO"), sym(11, "OOFfFfFjOO"), sym(11, "OFFfFfFjfO"),
              sym(11, "OFffFffjjO"), sym(11, "OWWwwWWwwO"), sym(13, "OsddsO"),
              sym(13, "OWdwWO"), sym(13, "OBdbBO"), sym(13, "OBbbBO"), sym(13, "ObOObO"),
              sym(0, ""), sym(0, "")],
        "R": [*[sym(0, "") for _ in range(15)], sym(14, "OWWwO"), sym(13, "OPPWqqO"),
              sym(13, "OPqPqqO"), sym(13, "OqqPyqO"), sym(13, "OWyqqWO"), sym(13, "OFsFfjO"),
              sym(12, "OFfFfFjO"), sym(12, "OFFfFjfO"), sym(12, "OffFfjjO"), sym(12, "OWWwwWO"),
              sym(14, "Ossdo"), sym(14, "OWWwo"), sym(14, "OBBbo"), sym(14, "OBBBb"),
              sym(14, "ObbbO"), sym(0, ""), sym(0, "")],
        "B": [*[sym(0, "") for _ in range(15)], sym(13, "OWwwWO"), sym(12, "OqqqqqyO"),
              sym(11, "OqqqqqqqyO"), sym(11, "OqqPqqyqyO"), sym(11, "OWyqqqqyWO"),
              sym(11, "OdOFffjOdO"), sym(11, "OOFfFfFjOO"), sym(11, "OFfFfFjjfO"),
              sym(11, "OffFffjjjO"), sym(11, "OWWwwWWwwO"), sym(13, "OddcdO"),
              sym(13, "OWdwWO"), sym(13, "OBdbBO"), sym(13, "OBbbBO"), sym(13, "ObOObO"),
              sym(0, ""), sym(0, "")],
    },
}

HER_HOLLY_F = [*[sym(0, "") for _ in range(6)], sym(19, "Pq"), sym(19, "Fq"), *[sym(0, "") for _ in range(24)]]
HER_HOLLY_R = [*[sym(0, "") for _ in range(6)], sym(15, "PF"), sym(16, "q"), *[sym(0, "") for _ in range(24)]]

# --- BEAR OUTFIT OVERLAYS (summer_cat / winter / christmas) ---
BEAR_OUTFITS = {
    "summer_cat": {
        "F": [*[sym(0, "") for _ in range(15)], sym(10, "OAAhhAAhhAAO"), sym(10, "OAAhAYYAhAHO"),
              sym(10, "OAhhAYYAhHHO"), sym(10, "OAhhhAAhhHHO"), sym(10, "OhhhhhhhhHHO"),
              sym(10, "OHHHHHHHHHHO"), *[sym(0, "") for _ in range(11)]],
        "R": [*[sym(0, "") for _ in range(15)], sym(10, "OAAhhAAhhAHO"), sym(10, "OAAhhWWAAHHO"),
              sym(10, "OAhhhwwAAHHO"), sym(10, "OAhhhwWAHHHO"), sym(10, "OhhhhwHHHHHO"),
              sym(10, "OHHHHHHHHHHO"), *[sym(0, "") for _ in range(11)]],
        "B": [*[sym(0, "") for _ in range(15)], sym(10, "OAhhhhhhhHHO"), sym(10, "OAhhhhhhhHHO"),
              sym(10, "OhhhhhhhhHHO"), sym(10, "OhhhhhhhhHHO"), sym(10, "OhhhhhhhhHHO"),
              sym(10, "OHHHHHHHHHHO"), *[sym(0, "") for _ in range(11)]],
    },
    "winter": {
        "F": [*[sym(0, "") for _ in range(13)], sym(10, "OFFfYfFfYffO"), sym(10, "OfjfFfYffjjO"),
              sym(10, "OTlTffjTTtlO"), sym(10, "OTtTjfYTTtlO"), sym(10, "OTtTfjTTTtlO"),
              sym(10, "OTtTllYTTtlO"), sym(10, "OTttTtlTTtlO"), sym(10, "OttttltTttlO"),
              sym(10, "OllllllllllO"), sym(10, "OWWwwWWwwWWO"), *[sym(0, "") for _ in range(9)]],
        "R": [*[sym(0, "") for _ in range(13)], sym(10, "OFFfYfFfYffO"), sym(10, "OfjfFfjffjjO"),
              sym(9, "OfjOTtTTtTtlO"), sym(9, "OjjOTtTTtTtlO"), sym(10, "OTtTtlWWTtlO"),
              sym(10, "OTtttlwWTtlO"), sym(10, "OttttlwWTllO"), sym(10, "OtttttlwlllO"),
              sym(10, "OllllllllllO"), sym(10, "OWWwwWWwwWWO"), *[sym(0, "") for _ in range(9)]],
        "B": [*[sym(0, "") for _ in range(13)], sym(10, "OFfYffYfFffO"), sym(10, "OfjffjFfjfjO"),
              sym(10, "OTtTTffjTtlO"), sym(10, "OTtTTjfYTtlO"), sym(10, "OTttTfjTTtlO"),
              sym(10, "OTttTllTTtlO"), sym(10, "OttttTttttlO"), sym(10, "OttttTttttlO"),
              sym(10, "OllllllllllO"), sym(10, "OWWwwWWwwWWO"), *[sym(0, "") for _ in range(9)]],
    },
    "christmas": {
        "F": [sym(0, ""), sym(15, "OWWO"), sym(13, "OFFfWO"), sym(12, "OFFffjO"),
              sym(12, "OfjjfjO"), sym(12, "OWWWWwO"), *[sym(0, "") for _ in range(8)],
              sym(10, "OWWWwwWWWwwO"), sym(10, "OFFfPPfPPffO"), sym(10, "OFffFFYFFffO"),
              sym(10, "OFfFFYYYFFfO"), sym(10, "OfjfFFYFFjjO"), sym(10, "OfjPPfPPfjjO"),
              sym(10, "OfjjjjjjjjjO"), sym(10, "OWWwwWWwwWWO"), *[sym(0, "") for _ in range(10)]],
        "R": [sym(0, ""), sym(10, "OWWO"), sym(11, "OWFfFO"), sym(12, "OFFffjO"),
              sym(12, "OfjjfjO"), sym(12, "OWWWWwO"), *[sym(0, "") for _ in range(8)],
              sym(10, "OWWWwwWWWwwO"), sym(10, "OFFfPPfPPffO"), sym(10, "OFfffFFfffjO"),
              sym(10, "OFffjWWfFfjO"), sym(10, "OfjfjwwFfjjO"), sym(10, "OfjPPwWPfjjO"),
              sym(10, "OfjjjjwjjjjO"), sym(10, "OWWwwWWwwWWO"), *[sym(0, "") for _ in range(10)]],
        "B": [sym(0, ""), sym(15, "OWWO"), sym(13, "OFFfWO"), sym(12, "OFFffjO"),
              sym(12, "OfjjfjO"), sym(12, "OWWWWwO"), *[sym(0, "") for _ in range(8)],
              sym(10, "OWWWwwWWWwwO"), sym(10, "OFfPPfPPfjjO"), sym(10, "OFfFFffFFjjO"),
              sym(10, "OfjFFWWFFjjO"), sym(10, "OfjfFFFFfjjO"), sym(10, "OfjPPfPPfjjO"),
              sym(10, "OfjjjjjjjjjO"), sym(10, "OWWwwWWwwWWO"), *[sym(0, "") for _ in range(10)]],
    },
}


def build_wardrobe_rack() -> Image.Image:
    """24x42 Carved-Oak Entryway Coat Rack (PIXEL_ART_BIBLE compliant)."""
    im = Image.new("RGBA", (24, 42), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ink, wd0, wd1, wd2, wd3, wd4 = map(hex_rgba, ["#2b1710", "#462a1d", "#6e4529", "#96613b", "#be8856", "#ddb17a"])
    br1, br2, br3 = map(hex_rgba, ["#ba8935", "#e6bd64", "#fff2b8"])
    sc0, sc1, sc2 = map(hex_rgba, ["#8c2c37", "#c94952", "#ed787c"])
    ct0, ct1, ct2 = map(hex_rgba, ["#a88b6b", "#d9bfa0", "#f2e2ca"])
    ht1, ht2 = map(hex_rgba, ["#467a4b", "#6da665"])

    d.rectangle([10, 1, 13, 4], fill=ink); d.rectangle([11, 2, 12, 3], fill=br2); im.putpixel((11, 2), br3)
    d.rectangle([10, 5, 13, 36], fill=ink); d.rectangle([11, 5, 12, 36], fill=wd2)
    for y in range(5, 36):
        im.putpixel((11, y), wd3 if y % 4 != 0 else wd4)
        im.putpixel((12, y), wd1 if y % 3 == 0 else wd2)
    for ry in (9, 17, 30):
        d.rectangle([9, ry, 14, ry + 1], fill=ink); d.line([(10, ry), (13, ry)], fill=wd3)
        im.putpixel((10, ry), wd4); im.putpixel((13, ry), wd1)
    # Brass hooks + knit beanie
    d.rectangle([4, 6, 6, 9], fill=ink); d.rectangle([6, 8, 9, 10], fill=ink)
    im.putpixel((5, 7), br3); im.putpixel((5, 8), br2); d.line([(6, 9), (9, 9)], fill=br1); im.putpixel((7, 9), br2)
    d.rectangle([17, 6, 19, 9], fill=ink); d.rectangle([14, 8, 17, 10], fill=ink)
    im.putpixel((18, 7), br2); im.putpixel((18, 8), br1); d.line([(14, 9), (17, 9)], fill=br1); im.putpixel((15, 9), br2)
    d.rectangle([2, 6, 7, 10], fill=ink); d.rectangle([3, 5, 6, 6], fill=ink); d.rectangle([3, 7, 6, 9], fill=ht1)
    im.putpixel((4, 6), ht2); im.putpixel((3, 7), ht2); d.line([(3, 9), (6, 9)], fill=ct2); im.putpixel((6, 9), ct1)
    # Soft-outlined oat winter coat & berry scarf
    d.rectangle([4, 13, 9, 27], fill=wd0); d.rectangle([3, 15, 8, 28], fill=wd0)
    d.rectangle([5, 14, 8, 26], fill=ct1); d.rectangle([4, 16, 7, 27], fill=ct1)
    d.line([(5, 14), (5, 25)], fill=ct2); d.line([(4, 16), (4, 24)], fill=ct2)
    d.line([(7, 15), (7, 27)], fill=ct0); d.line([(4, 27), (7, 27)], fill=ct0)
    d.rectangle([14, 10, 19, 14], fill=wd0); d.rectangle([15, 13, 20, 23], fill=wd0)
    d.rectangle([15, 11, 18, 13], fill=sc1); im.putpixel((15, 11), sc2); im.putpixel((16, 11), sc2)
    d.rectangle([16, 14, 19, 22], fill=sc1); d.line([(16, 14), (16, 20)], fill=sc2); d.line([(18, 15), (18, 22)], fill=sc0)
    im.putpixel((16, 23), ct2); im.putpixel((18, 23), ct1); im.putpixel((16, 24), wd0); im.putpixel((18, 24), wd0)
    # Carved oak tripod base
    d.rectangle([7, 34, 16, 37], fill=ink); d.rectangle([8, 35, 15, 36], fill=wd2); d.line([(8, 35), (12, 35)], fill=wd3)
    d.rectangle([4, 37, 9, 40], fill=ink); d.rectangle([5, 38, 8, 39], fill=wd2); im.putpixel((5, 38), wd3); im.putpixel((6, 38), wd3)
    d.rectangle([10, 37, 13, 41], fill=ink); d.rectangle([11, 38, 12, 40], fill=wd3); im.putpixel((12, 39), wd1)
    d.rectangle([14, 37, 19, 40], fill=ink); d.rectangle([15, 38, 18, 39], fill=wd1); im.putpixel((15, 38), wd2)
    return im
