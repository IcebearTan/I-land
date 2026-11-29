import { mixHex, mixRgb, seasideMoodAt, toHex } from './seasidePalette'
import { GARDEN_BLEED_BOTTOM, GARDEN_BLEED_TOP, GARDEN_BLEED_X, GARDEN_CANVAS_W, GARDEN_H, GARDEN_W } from './gardenArt'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  topCol: string,
  midCol: string,
  shadeCol: string,
): void {
  const half = Math.floor(w / 2)
  px(ctx, x - half + 4, y - 5, w - 8, 3, topCol)
  px(ctx, x - half + 2, y - 3, w - 4, 4, midCol)
  px(ctx, x - half, y, w, 4, midCol)
  px(ctx, x - half + 2, y + 3, w - 4, 2, shadeCol)
  px(ctx, x - Math.floor(w * 0.25), y - 7, Math.floor(w * 0.45), 3, topCol)
}

function drawFlagstone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, warm = false): void {
  px(ctx, x, y + 1, w, h, '#99927b')
  px(ctx, x, y, w - 1, h - 1, warm ? '#dcd4b8' : '#d2cab0')
  px(ctx, x + 1, y, Math.max(2, w - 3), 2, '#f2ecd7')
}

function drawPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  minY = -GARDEN_BLEED_TOP,
): void {
  ctx.fillStyle = color
  for (let dy = -ry; dy <= ry; dy++) {
    const py = cy + dy
    if (py < minY) continue
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))))
    if (half > 0) {
      ctx.fillRect(Math.floor(cx - half + GARDEN_BLEED_X), Math.floor(py + GARDEN_BLEED_TOP), half * 2, 1)
    }
  }
}

function drawCrescentMoon(ctx: CanvasRenderingContext2D, mx: number, my: number, night: number): void {
  const hi = `rgba(255, 248, 214, ${(night * 0.96).toFixed(2)})`
  const glow = `rgba(255, 236, 178, ${(night * 0.22).toFixed(2)})`
  // 柔和月晕
  drawPixelEllipse(ctx, mx, my, 10, 10, glow)
  // 逐行手绘 16-bit 弯月弧线（饱满圆润，绝非方括号）
  const rows: ReadonlyArray<readonly [number, number, number]> = [
    [-5, -1, 4], [-4, -3, 4], [-3, -4, 3], [-2, -5, 3], [-1, -5, 2],
    [0, -5, 2], [1, -5, 3], [2, -4, 3], [3, -3, 4], [4, -1, 4],
  ]
  for (const [dy, dx, w] of rows) {
    px(ctx, mx + dx, my + dy, w, 1, hi)
  }
}

function drawHydrangeaBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, bloomCol: string): void {
  px(ctx, x + 1, y + 8, w - 2, 3, 'rgba(42, 74, 42, 0.26)')
  px(ctx, x, y + 2, w, 7, '#3f7640')
  px(ctx, x + 2, y, w - 4, 7, '#5c9c4e')
  px(ctx, x + 4, y - 1, w - 8, 4, '#7ebc60')
  for (let bx = x + 3; bx < x + w - 5; bx += 7) {
    const by = y + ((bx % 2 === 0) ? 1 : 3)
    px(ctx, bx, by, 4, 3, bloomCol)
    px(ctx, bx + 1, by, 2, 1, '#fffaf0')
  }
}

function drawGardenTuft(ctx: CanvasRenderingContext2D, x: number, y: number, bright: boolean): void {
  const shade = bright ? '#6aa655' : '#5b944c'
  const tip = bright ? '#b6dc82' : '#96cc6c'
  px(ctx, x, y + 1, 1, 2, shade)
  px(ctx, x + 2, y, 1, 3, shade)
  px(ctx, x + 4, y + 1, 1, 2, shade)
  px(ctx, x + 2, y - 1, 1, 1, tip)
}

function drawBlossomCluster(ctx: CanvasRenderingContext2D, x: number, y: number, petal: string, core = '#ffe28a'): void {
  px(ctx, x, y + 1, 1, 3, '#4c8248')
  px(ctx, x - 2, y + 2, 2, 1, '#68a454')
  px(ctx, x + 1, y + 3, 2, 1, '#68a454')
  px(ctx, x - 1, y - 1, 3, 3, petal)
  px(ctx, x - 2, y, 5, 1, petal)
  px(ctx, x, y, 1, 1, core)
}

function drawLavenderSprig(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x, y + 2, 1, 4, '#568c4d')
  px(ctx, x - 1, y + 4, 3, 1, '#6fa65c')
  px(ctx, x - 1, y, 3, 2, '#9a84cc')
  px(ctx, x, y - 2, 2, 3, '#bca8ea')
  px(ctx, x, y - 2, 1, 1, '#e4d8ff')
}

/**
 * 绘制海风花圃的天空、远海、阳光草坪、暖奶油石板庭院与边界花境。
 * 保持与主岛一致的清新通透 16-bit 星露谷色彩（零重复网格、零脏污噪点）。
 */
export function paintGardenGround(ctx: CanvasRenderingContext2D, hour: number): void {
  const mood = seasideMoodAt(hour)
  const night = mood.night
  const dusk = mood.dusk

  // 1. 延展天空层次（y = -260..34）
  for (let y = -GARDEN_BLEED_TOP; y < 34; y += 2) {
    const t = Math.max(0, Math.min(1, (y + GARDEN_BLEED_TOP) / (GARDEN_BLEED_TOP + 34)))
    const col = t < 0.58
      ? mixRgb(mood.skyTop, mood.skyMid, t / 0.58)
      : mixRgb(mood.skyMid, mood.skyHorizon, (t - 0.58) / 0.42)
    px(ctx, -GARDEN_BLEED_X, y, GARDEN_CANVAS_W, 2, col)
  }

  // 天空云朵（白天奶油云 / 晨昏蜜桃云）与夜空弦月星辰
  if (night < 0.65) {
    const topCol = dusk > 0.25 ? '#ffe7c4' : '#fffdf6'
    const midCol = dusk > 0.25 ? '#f5b89e' : '#edf6ff'
    const shadeCol = dusk > 0.25 ? '#be8494' : '#c4dcf2'
    for (const [cx, cy, cw] of [
      [-58, -14, 42], [28, -22, 48], [134, -30, 56], [244, -18, 46], [344, -24, 42],
      [74, 8, 34], [286, 10, 32],
    ] as const) {
      drawCloud(ctx, cx, cy, cw, topCol, midCol, shadeCol)
    }
  }
  if (night > 0.2) {
    // 手绘圆润 16-bit 弯月（宽屏桌面与竖屏手机皆清晰可见于海面右上空）
    drawCrescentMoon(ctx, 278, 14, night)
    // 错落星尘
    for (let i = 0; i < 36; i++) {
      const sx = -96 + ((i * 59 + 17) % (GARDEN_CANVAS_W - 24))
      const sy = -130 + ((i * 23 + 11) % 152)
      const big = i % 5 === 0
      px(ctx, sx, sy, big ? 2 : 1, big ? 2 : 1, `rgba(255, 250, 228, ${(night * (big ? 0.85 : 0.55)).toFixed(2)})`)
    }
  }

  // 2. 层次分明的远方海面带（y = 33..56）+ 远礁剪影 + 光带粼光
  const seaHorizon = mixHex(toHex(mood.seaFar), toHex(mood.skyHorizon), 0.26)
  px(ctx, -GARDEN_BLEED_X, 33, GARDEN_CANVAS_W, 4, seaHorizon)
  px(ctx, -GARDEN_BLEED_X, 37, GARDEN_CANVAS_W, 6, toHex(mood.seaFar))
  px(ctx, -GARDEN_BLEED_X, 43, GARDEN_CANVAS_W, 6, toHex(mood.seaMid))
  px(ctx, -GARDEN_BLEED_X, 49, GARDEN_CANVAS_W, 7, toHex(mood.seaNear))
  // 远海小岛剪影（极淡远景层次）
  const isleCol = mixHex(toHex(mood.seaFar), toHex(mood.skyHorizon), 0.14)
  px(ctx, 26, 32, 24, 3, isleCol)
  px(ctx, 32, 30, 12, 2, isleCol)
  px(ctx, 274, 33, 18, 2, isleCol)
  // 柔和海面中心光路与浪线
  const glint = mixHex(toHex(mood.foam), toHex(mood.seaNear), 0.25)
  for (let row = 0; row < 4; row++) {
    const ry = 38 + row * 4
    const span = 18 + row * 8
    px(ctx, 160 - span / 2, ry, span, 1, glint)
  }
  for (let sx = -92; sx < GARDEN_W + GARDEN_BLEED_X - 10; sx += 34) {
    px(ctx, sx, 41 + (Math.abs(sx) % 3), 9, 1, glint)
    px(ctx, sx + 14, 48 + (Math.abs(sx) % 2), 6, 1, toHex(mood.foam))
  }
  // 贴近崖边的白色碎浪线
  px(ctx, -GARDEN_BLEED_X, 53, GARDEN_CANVAS_W, 2, mixHex(toHex(mood.foam), toHex(mood.seaNear), 0.35))

  // 3. 清新通透的阳光草坪（y = 55..500，自然椭圆阳光草坡，彻底告别矩形色块接缝）
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, GARDEN_H + GARDEN_BLEED_BOTTOM - 55, '#7cb85e')
  // 临海草坡顶缘立体收边
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 2, '#5c964c')
  px(ctx, -GARDEN_BLEED_X, 57, GARDEN_CANVAS_W, 3, '#6da856')
  // 自然曲线阳光草坡（柔和椭圆过渡，限定在 y >= 60 绝不越过海岸草缘）
  drawPixelEllipse(ctx, 160, 148, 220, 96, '#88c366', 60)
  drawPixelEllipse(ctx, 160, 142, 148, 72, '#92cc6f', 60)
  drawPixelEllipse(ctx, -38, 136, 72, 42, '#88c366', 60)
  drawPixelEllipse(ctx, 362, 142, 74, 44, '#88c366', 60)
  // 底部前景柔和弧坡微深收底（竖屏手机自然舒展，零生硬横线）
  drawPixelEllipse(ctx, 160, 390, 340, 135, '#71ac55', 60)
  drawPixelEllipse(ctx, 160, 445, 340, 120, '#68a24e', 60)

  // 4. 中央暖奶油碎石园艺庭院（承托 2×3 雕花橡木花床）
  // 庭院外围青石矮缘（四边整齐收口，四角软化）
  px(ctx, 76, 77, 172, 118, '#6ca555')
  px(ctx, 78, 79, 168, 114, '#c7bea0')
  px(ctx, 80, 81, 164, 110, '#dfd6b6')
  px(ctx, 82, 83, 160, 106, '#e9e1c5')
  // 四角草皮软化切角
  for (const [cx, cy] of [[78, 79], [240, 79], [78, 187], [240, 187]] as const) {
    px(ctx, cx, cy, 6, 6, '#92cc6f')
  }
  // 庭院碎石轻微暖亮高光片（清爽不脏）
  for (const [gx, gy, gw] of [
    [94, 86, 12], [154, 88, 16], [210, 86, 12],
    [88, 134, 14], [152, 135, 18], [218, 134, 14],
    [98, 182, 14], [154, 183, 18], [208, 182, 14],
  ] as const) {
    px(ctx, gx, gy, gw, 2, '#f3ecd4')
  }

  // 左侧园艺台 & 右侧邮花篮专属石板地坪（接地稳固）
  px(ctx, 16, 124, 60, 26, '#c7bea0')
  px(ctx, 18, 126, 56, 22, '#e4dcbe')
  px(ctx, 250, 126, 54, 24, '#c7bea0')
  px(ctx, 252, 128, 50, 20, '#e4dcbe')

  // 5. 精致手工铺装庭院步石（上排、侧联、下排与南向入园花径）
  const stones: Array<[number, number, number, number, boolean]> = [
    [102, 82, 18, 6, false], [128, 83, 16, 6, true], [152, 81, 20, 7, false], [180, 83, 16, 6, true], [204, 82, 18, 6, false],
    [76, 133, 12, 6, true], [234, 133, 12, 6, true],
    [100, 188, 22, 7, false], [130, 190, 20, 7, true], [156, 188, 24, 7, false], [188, 190, 20, 7, true], [216, 188, 20, 7, false],
    // 南向迎宾石板路（直通底部出血区，竖屏手机视野同样饱满精致）
    [151, 202, 24, 8, false], [154, 216, 20, 7, true], [150, 230, 24, 8, false],
    [154, 245, 20, 7, true], [152, 260, 22, 8, false], [155, 276, 18, 7, true],
  ]
  for (const [sx, sy, sw, sh, warm] of stones) {
    drawFlagstone(ctx, sx, sy, sw, sh, warm)
  }

  // 6. 沿栅栏脚部的茂密海风绣球花灌木丛（覆盖左右出血区）
  for (const [bx, by, bw, col] of [
    [-92, 61, 30, '#a8d5f7'], [-46, 60, 34, '#f4a8be'], [-4, 62, 26, '#fff3cf'],
    [28, 61, 30, '#a8d5f7'], [264, 61, 30, '#f4a8be'], [304, 62, 28, '#a8d5f7'],
    [344, 60, 34, '#fff3cf'], [388, 61, 30, '#f4a8be'],
  ] as const) {
    drawHydrangeaBush(ctx, bx, by, bw, col)
  }

  // 庭院两侧与南向花径边缘的薰衣草、野花群落与清爽草簇
  for (const [lx, ly] of [
    [126, 206], [134, 212], [188, 206], [196, 213],
    [130, 234], [192, 236], [68, 178], [250, 178],
  ] as const) {
    drawLavenderSprig(ctx, lx, ly)
  }

  for (const [fx, fy, col] of [
    [-54, 114, '#ffe18c'], [-34, 168, '#f6a8bc'], [-70, 198, '#fff7dc'],
    [18, 92, '#ffe18c'], [26, 178, '#f6a8bc'], [36, 184, '#fff7dc'],
    [60, 210, '#b6dcfa'], [72, 216, '#fff7dc'], [112, 224, '#ffe18c'],
    [214, 222, '#f6a8bc'], [254, 208, '#ffe18c'], [266, 214, '#fff7dc'],
    [296, 92, '#b6dcfa'], [294, 178, '#f6a8bc'], [342, 122, '#ffe18c'],
    [362, 174, '#b6dcfa'], [348, 216, '#fff7dc'], [104, 256, '#fff7dc'], [216, 254, '#ffe18c'],
    [118, 294, '#f6a8bc'], [126, 300, '#fff7dc'], [204, 298, '#b6dcfa'], [212, 304, '#ffe18c'],
    [76, 326, '#fff7dc'], [246, 330, '#f6a8bc'],
  ] as const) {
    drawBlossomCluster(ctx, fx, fy, col)
  }

  for (const [tx, ty, bright] of [
    [-66, 94, false], [-22, 134, false], [-44, 224, false],
    [12, 160, true], [48, 196, true], [96, 238, true],
    [226, 236, true], [278, 196, true], [308, 154, true],
    [346, 94, false], [378, 144, false], [356, 240, false],
    [76, 266, false], [244, 268, false], [108, 336, false], [220, 338, false],
  ] as const) {
    drawGardenTuft(ctx, tx, ty, bright)
  }
}
