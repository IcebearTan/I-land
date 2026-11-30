---
name: iland-pixel-art
description: >-
  Enforces the unified 16-bit Stardew pixel art bible, palette discipline, PNG sprite pipeline,
  and automated quality gate for all Phaser scenes, sprites, and seasonal skins in I-land
  (`D:\OpenClaw\I-land`). Activate whenever creating, editing, upgrading, or reviewing any
  scene backdrop, building, tree, furniture, prop, flower, icon, or festival skin in I-land.
---

# I-land 16-bit 像素美术与场景工艺规范

完整权威文档：`D:\OpenClaw\I-land\docs\PIXEL_ART_BIBLE.md`。

## 开工前必检六条硬红线

1. **双轨轮廓色**：建筑/树木/家具/道具/花卉/UI 统一使用深焙橡木墨（`#2b1710`~`#3b2117`），角色与小动物保留 `#20222e`（白熊 `#8c999a`）；**严禁 `#000000` 纯黑与 `#4a3b55` 早期紫灰**。
2. **纯二值透明 PNG**：`frontend/public/art-v2/**/*.png` 必须 100% 二值 Alpha（仅 `0` 或 `255`，`0` 半透明毛边）；左上 45° 暖阳受光，4–6 阶索引色阶。
3. **4×4 Bayer 自然底图**：大面积天空、海面、草地、沙滩、泥土、大窗景必须采用 4×4 Bayer 像素编织，禁止平滑无抖动直条渐变或纯色平涂。
4. **独立 PNG 入库（禁代码补丁）**：场景中大型道具、家具、树木、云朵、花卉一律以 16-bit PNG / Atlas 存入 `frontend/public/art-v2/<category>/`，集中注册在 `frontend/src/visual/artV2.ts` 并同步 `README.md` / `SOURCES.md`；禁止用 `PixelArt.rect` 临时拼凑常驻道具，禁止留存零引用死图。
5. **100% 整数倍像素网格**：严禁对任何像素精灵调用非整数 `.setScale()`（如 `0.4 / 0.62 / 0.75 / 1.25`）；多尺寸或动画态必须绘制原生 1:1 整数帧。
6. **可换肤接地与统一图标**：户外建筑/树根/道具底部严禁焊死盛夏草皮或积雪；DOM 功能图标与贴纸 100% 走 `PixelIcon`（`16×16` PNG），严禁新增内联 `<svg>` 图标或系统彩色 Emoji。

## 制作与验收 SOP

1. **视觉预览板先行**：生成新 PNG 后，先在会话制品目录拼出 **1× 原寸 + 3× 放大 + 昼夜对比图板** 交用户目视确认，获批后再写入 `frontend/public/art-v2/` 并接线。
2. **提交前必跑自动门禁**：
   ```bash
   python D:\OpenClaw\I-land\scripts\audit_pixel_art.py --strict
   ```
   确认 PNG 纯度、死图、禁止色、非整数缩放、内联 UI SVG 全部 **0 违规**（若存在阶段 2.5 尚未改造的历史白名单项，禁止新增任何一项）。
3. **构建与实景验收**：跑通 WSL2 `npx tsc --noEmit && npm run build`、相关场景单测，并截取浏览器昼/夜实景图确认无错位或层级穿帮。
