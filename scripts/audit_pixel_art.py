#!/usr/bin/env python3
"""
I-land 16-bit Pixel Art & UI Guardrail Auditor (docs/PIXEL_ART_BIBLE.md).

Checks:
  1. All PNGs under frontend/public/art-v2/**:
     - Zero semi-transparent pixels (alpha must be 0 or 255)
     - Zero pure black (#000000) visible pixels
     - Zero legacy purple-grey (#4a3b55) visible pixels
     - Zero unreferenced / orphan PNG files
  2. Frontend source under frontend/src/**:
     - Zero legacy #4a3b55 outlines in TS/TSX/CSS
     - Zero inline <svg> UI icons in TSX
     - Zero non-integer sprite .setScale(...) calls (excluding *Lighting.ts & text labels)
     - Zero iland-ui-style CSS violations (non-zero border-radius, faux-bold, banned fonts)

Usage:
  python scripts/audit_pixel_art.py [--strict]
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = REPO_ROOT / "frontend"
SRC_DIR = FRONTEND_DIR / "src"
ART_DIR = FRONTEND_DIR / "public" / "art-v2"

FORBIDDEN_RGB = {
    (0, 0, 0): "#000000 (pure black)",
    (74, 59, 85): "#4a3b55 (legacy purple-grey)",
}

# Zero tracked non-integer scale debt (Phase 2.5D cleared gardenAmbience.ts butterflies).
KNOWN_NON_INT_SCALE_DEBT: set[str] = set()


def load_corpus() -> tuple[str, set[str], set[str], set[str]]:
    chunks: list[str] = []
    for ext in ("*.ts", "*.tsx", "*.css"):
        for p in SRC_DIR.rglob(ext):
            chunks.append(p.read_text(encoding="utf-8", errors="ignore"))
    tmj = ART_DIR / "home-room.tmj"
    tmj_text = tmj.read_text(encoding="utf-8", errors="ignore") if tmj.exists() else ""
    corpus = "\n".join(chunks)

    pixel_icon_tsx = (SRC_DIR / "components" / "PixelIcon.tsx").read_text(encoding="utf-8")
    icon_names = set(re.findall(r"\|\s*'([a-z0-9-]+)'", pixel_icon_tsx))

    ceremony_ts = (SRC_DIR / "components" / "capsules" / "ceremonyAssets.ts").read_text(encoding="utf-8")
    ceremony_keys = set(re.findall(r"'([a-z0-9-]+)'", ceremony_ts))

    tmj_images = set(re.findall(r'"image"\s*:\s*"([^"]+)"', tmj_text))
    return corpus, icon_names, ceremony_keys, tmj_images


def is_png_referenced(
    rel: str,
    corpus: str,
    icon_names: set[str],
    ceremony_keys: set[str],
    tmj_images: set[str],
) -> bool:
    if f"/art-v2/{rel}" in corpus or rel in tmj_images:
        return True
    p = Path(rel)
    if p.parts[0] == "ui" and len(p.parts) == 3 and p.parts[1] == "icons":
        return p.stem in icon_names
    if p.parts[0] == "ceremony":
        return p.stem in ceremony_keys
    if p.parts[0] == "characters" and p.name in ("bear-idle-down.png", "her-idle-down.png"):
        return "${character}-idle-down.png" in corpus or p.name in corpus
    return False


def audit_pngs() -> tuple[int, int, list[str]]:
    corpus, icon_names, ceremony_keys, tmj_images = load_corpus()
    pngs = sorted(ART_DIR.rglob("*.png"))
    total_bytes = sum(p.stat().st_size for p in pngs)
    issues: list[str] = []

    for p in pngs:
        rel = p.relative_to(ART_DIR).as_posix()
        im = Image.open(p).convert("RGBA")
        px = im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata()
        semi = 0
        bad_colors: dict[str, int] = {}
        for r, g, b, a in px:
            if 0 < a < 255:
                semi += 1
            elif a == 255 and (r, g, b) in FORBIDDEN_RGB:
                label = FORBIDDEN_RGB[(r, g, b)]
                bad_colors[label] = bad_colors.get(label, 0) + 1
        if semi:
            issues.append(f"[PNG semi-alpha] {rel}: {semi} pixel(s) with 0 < alpha < 255")
        for label, cnt in bad_colors.items():
            issues.append(f"[PNG forbidden-color] {rel}: {cnt} pixel(s) of {label}")
        if not is_png_referenced(rel, corpus, icon_names, ceremony_keys, tmj_images):
            issues.append(f"[PNG orphan] {rel}: not referenced in src/ or home-room.tmj")
    return len(pngs), total_bytes, issues


def audit_sources() -> tuple[list[str], list[str]]:
    issues: list[str] = []
    warnings: list[str] = []

    scale_re = re.compile(r"\.setScale\(\s*([^)]+)\)")
    num_re = re.compile(r"^-?\d+(\.\d+)?$")
    text_hint_re = re.compile(r"(text|prompt|label|tag|sign|hint|bubble|glow|halo|beam|pulse|shadow|light)", re.I)

    for ext in ("*.ts", "*.tsx", "*.css"):
        for p in sorted(SRC_DIR.rglob(ext)):
            rel = p.relative_to(SRC_DIR).as_posix()
            text = p.read_text(encoding="utf-8", errors="ignore")
            lines = text.splitlines()

            for lineno, line in enumerate(lines, 1):
                low = line.lower()
                if "#4a3b55" in low:
                    issues.append(f"[SRC legacy-outline] {rel}:{lineno}: contains #4a3b55")
                if ext == "*.tsx" and "<svg" in low:
                    issues.append(f"[SRC inline-svg] {rel}:{lineno}: inline <svg> forbidden (use PixelIcon)")
                if ext == "*.css":
                    br_m = re.search(r"border-radius\s*:\s*([^;}\n]+)", low)
                    if br_m:
                        val = br_m.group(1).replace("!important", "").strip()
                        if val not in ("0", "0px", "0 0 0 0"):
                            issues.append(f"[CSS border-radius] {rel}:{lineno}: {line.strip()}")
                    if re.search(r"font-weight\s*:\s*(?:[5-9]00|bold|bolder)", low):
                        issues.append(f"[CSS faux-bold] {rel}:{lineno}: {line.strip()}")
                    ff_m = re.search(r"font-family\s*:\s*([^;}\n]+)", low)
                    if ff_m:
                        ff_val = ff_m.group(1).strip()
                        if not (ff_val.startswith("var(--px-font") or ff_val.startswith("'arkpixel'") or ff_val.startswith('"arkpixel"') or ff_val == "inherit"):
                            issues.append(f"[CSS banned-font] {rel}:{lineno}: {line.strip()}")

                if ext == "*.ts" and "Lighting.ts" not in rel and ".setScale(" in line:
                    ctx_window = "\n".join(lines[max(0, lineno - 4):lineno])
                    if text_hint_re.search(ctx_window):
                        continue
                    for m in scale_re.finditer(line):
                        args = [a.strip() for a in m.group(1).split(",")]
                        non_int = False
                        for a in args:
                            if num_re.match(a):
                                val = float(a)
                                if not val.is_integer():
                                    non_int = True
                            elif any(tok in a for tok in ("flap", "scale", ".")):
                                non_int = True
                        if non_int:
                            msg = f"[SRC non-int-scale] {rel}:{lineno}: {line.strip()}"
                            if rel in KNOWN_NON_INT_SCALE_DEBT:
                                warnings.append(f"{msg} (tracked for Phase 2.5D)")
                            else:
                                issues.append(msg)
    return issues, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="I-land 16-bit Pixel Art & UI Guardrail Auditor")
    parser.add_argument("--strict", action="store_true", help="Exit non-zero on any violation")
    args = parser.parse_args()

    png_count, total_bytes, png_issues = audit_pngs()
    src_issues, warnings = audit_sources()
    all_issues = png_issues + src_issues

    print(f"I-land Pixel Art Audit: {png_count} PNGs ({total_bytes / 1024:.1f} KB)")
    if warnings:
        print(f"Tracked warnings ({len(warnings)}):")
        for w in warnings:
            print(f"  WARN  {w}")
    if all_issues:
        print(f"VIOLATIONS ({len(all_issues)}):")
        for item in all_issues:
            print(f"  FAIL  {item}")
        return 1 if args.strict else 0

    print("PIXEL_ART_AUDIT_0_VIOLATIONS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
