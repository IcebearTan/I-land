import { hash2 } from '../art'
import { mixHex, seasideMoodAt, toHex } from './seasidePalette'
import {
  GARDEN_BEDS,
  GARDEN_BLEED_TOP,
  GARDEN_BLEED_X,
  GARDEN_CANVAS_H,
  GARDEN_CANVAS_W,
  GARDEN_W,
} from './gardenArt'

type Rgb = readonly [number, number, number]

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const

function bayerAt(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16
}

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale
  const sy = y / scale
  const ix = Math.floor(sx)
  const iy = Math.floor(sy)
  const fx = sx - ix
  const fy = sy - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix + seed * 17, iy + seed * 31)
  const b = hash2(ix + 1 + seed * 17, iy + seed * 31)
  const c = hash2(ix + seed * 17, iy + 1 + seed * 31)
  const d = hash2(ix + 1 + seed * 17, iy + 1 + seed * 31)
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

// 与主岛（3a686ff）完全同源的 16-bit 明快星露谷色板
const PAL = {
  grassRim: [95, 156, 80] as Rgb,
  grassDeep: [108, 170, 86] as Rgb,
  grassBase: [125, 188, 95] as Rgb,
  grassWarm: [142, 200, 104] as Rgb,
  grassSun: [159, 212, 115] as Rgb,
  // 庭院细腻暖奶油碎石（明亮温润、颗粒清晰不发脏）
  gravelShade: [204, 194, 166] as Rgb,
  gravelMid: [223, 214, 185] as Rgb,
  gravelWarm: [235, 227, 200] as Rgb,
  gravelHi: [246, 240, 217] as Rgb,
  // 南向磨旧乡间入园土径（与主岛道路质感一脉相承）
  pathEdge: [206, 178, 131] as Rgb,
  pathMid: [229, 204, 155] as Rgb,
  pathWorn: [243, 224, 182] as Rgb,
  pathHi: [250, 236, 202] as Rgb,
}

function inRoundedRect(x: number, y: number, l: number, t: number, r: number, b: number, corner: number): boolean {
  if (x < l || x > r || y < t || y > b) return false
  const dx = Math.max(l + corner - x, 0, x - (r - corner))
  const dy = Math.max(t + corner - y, 0, y - (b - corner))
  return dx * dx + dy * dy <= corner * corner
}

/** 仅在实际遮挡物（栅栏、花棚柱、灌木、工作台、邮花篮台、陶盆、木桶、花床）脚下投落克制阴影。 */
function gardenShadowAt(wx: number, wy: number): number {
  let s = 0
  // 白橡木栅栏底缘窄影
  if (wy >= 66 && wy <= 69) s = Math.max(s, wy <= 67 ? 0.14 : 0.08)
  // 花棚两根立柱与顶部藤蔓投落的轻柔斑驳凉荫
  if (wx >= 81 && wx <= 96 && wy >= 69 && wy <= 75) s = Math.max(s, 0.18)
  if (wx >= 225 && wx <= 240 && wy >= 69 && wy <= 75) s = Math.max(s, 0.18)
  if (wx >= 92 && wx <= 228 && wy >= 68 && wy <= 74 && ((wx + wy) & 3) !== 0) s = Math.max(s, 0.07)
  // 左侧工作台 & 右侧邮花篮台底部稳固落地影
  if (wx >= 22 && wx <= 72 && wy >= 141 && wy <= 146) s = Math.max(s, wy <= 143 ? 0.18 : 0.10)
  if (wx >= 258 && wx <= 299 && wy >= 143 && wy <= 148) s = Math.max(s, wy <= 145 ? 0.18 : 0.10)
  // 西南陶盆组 & 东南蓄水木桶脚下轻影
  if (wx >= 62 && wx <= 75 && wy >= 186 && wy <= 190) s = Math.max(s, 0.15)
  if (wx >= 249 && wx <= 265 && wy >= 186 && wy <= 191) s = Math.max(s, 0.17)
  // 6 格高架花床底部极窄贴地影
  for (let i = 0; i < GARDEN_BEDS.length; i++) {
    const b = GARDEN_BEDS[i]
    if (wx >= b.x - 19 && wx <= b.x + 21 && wy >= b.y + 15 && wy <= b.y + 18) {
      s = Math.max(s, wy <= b.y + 16 ? 0.18 : 0.10)
    }
  }
  return s
}

/** 逐像素 Bayer 像素编织烘焙底图：天空 + 远海 + 阳光草坡 + 暖碎石庭院 + 磨旧南向花径。 */
function bakePixelWeaveTerrain(ctx: CanvasRenderingContext2D, hour: number): void {
  const mood = seasideMoodAt(hour)
  const seaHorizon = lerpRgb(mood.seaFar, mood.skyHorizon, 0.28)
  const seaFoamMix = lerpRgb(mood.foam, mood.seaNear, 0.34)
  const img = ctx.createImageData(GARDEN_CANVAS_W, GARDEN_CANVAS_H)
  const data = img.data

  for (let cy = 0; cy < GARDEN_CANVAS_H; cy++) {
    const wy = cy - GARDEN_BLEED_TOP
    for (let cx = 0; cx < GARDEN_CANVAS_W; cx++) {
      const wx = cx - GARDEN_BLEED_X
      const bayer = bayerAt(cx, cy)
      let rgb: Rgb

      if (wy < 33) {
        // 1. 细腻 Bayer 像素抖动天空（零生硬色带）
        const t = Math.max(0, Math.min(1, (wy + GARDEN_BLEED_TOP) / (GARDEN_BLEED_TOP + 33)))
        const step = Math.floor(t * 28 + (bayer - 0.5) * 0.9) / 28
        const st = Math.max(0, Math.min(1, step))
        rgb = st < 0.58
          ? lerpRgb(mood.skyTop, mood.skyMid, st / 0.58)
          : lerpRgb(mood.skyMid, mood.skyHorizon, (st - 0.58) / 0.42)
      } else if (wy < 56) {
        // 2. 5 阶 Bayer 像素编织海面 + 柔和水平波光
        const wave = (smoothNoise(wx * 0.7, wy * 2.2, 10, 5) - 0.5) * 1.8
        const sy = wy + wave
        if (sy < 36.5) rgb = bayer < (sy - 33) / 3.5 ? mood.seaFar : seaHorizon
        else if (sy < 42.5) rgb = bayer < (sy - 36.5) / 6 ? mood.seaMid : mood.seaFar
        else if (sy < 49.5) rgb = bayer < (sy - 42.5) / 7 ? mood.seaNear : mood.seaMid
        else if (wy >= 53) rgb = bayer < 0.7 ? seaFoamMix : mood.seaNear
        else rgb = mood.seaNear
      } else {
        // 3. 鲜活 4 阶像素编织阳光草坪（与主岛完全一致的触感与生机）
        const nMacro = smoothNoise(wx, wy, 28, 1)
        const nMid = smoothNoise(wx, wy, 12, 2)
        const nFine = smoothNoise(wx, wy, 5.5, 3)

        const distCenter = Math.hypot((wx - 160) / 195, (wy - 146) / 118)
        const sunnyBoost = Math.max(0, 1 - distCenter) * 0.24
        const southDepth = Math.max(0, (wy - 228) / 240) * 0.24
        const cliffCool = Math.max(0, (70 - wy) / 16) * 0.16
        const meadowTone = nMacro * 0.56 + nMid * 0.32 + nFine * 0.12 + sunnyBoost - southDepth - cliffCool

        if (wy < 57) rgb = PAL.grassRim
        else if (wy < 60) rgb = bayer < (wy - 57) / 3 ? PAL.grassDeep : PAL.grassRim
        else if (meadowTone < 0.34 + (bayer - 0.5) * 0.09) rgb = PAL.grassDeep
        else if (meadowTone < 0.59 + (bayer - 0.5) * 0.095) rgb = PAL.grassBase
        else if (meadowTone < 0.80 + (bayer - 0.5) * 0.095) rgb = PAL.grassWarm
        else rgb = PAL.grassSun

        // 4. 南向温馨磨旧入园土径（y >= 191 自然蜿蜒延伸通往主岛，手机竖屏底部无尖尾截断）
        if (wy >= 191) {
          const curveX = 162 + Math.sin((wy - 192) * 0.036) * 5.5
          const halfW = 13.0 - Math.min(2.2, Math.max(0, (wy - 220) * 0.014))
          const edgeWave = (nMid - 0.5) * 2.2 + (nFine - 0.5) * 1.1
          const pd = Math.abs(wx - curveX) + edgeWave
          if (pd < halfW) {
            const wear = nMid * 0.55 + nFine * 0.45
            if (pd < halfW * 0.42) rgb = wear > 0.58 && bayer > 0.42 ? PAL.pathHi : PAL.pathWorn
            else if (pd < halfW * 0.74) {
              const t = (pd - halfW * 0.42) / (halfW * 0.32)
              rgb = bayer > t + (wear - 0.5) * 0.24 ? PAL.pathWorn : PAL.pathMid
            } else if (pd < halfW * 0.92) {
              const t = (pd - halfW * 0.74) / (halfW * 0.18)
              rgb = bayer < t * 0.76 ? PAL.pathEdge : PAL.pathMid
            } else if (bayer > (pd - halfW * 0.92) / (halfW * 0.08)) {
              rgb = PAL.pathEdge
            }
          }
        }

        // 5. 中央暖奶油碎石庭院 + 左右工作台/邮花篮石坪（像素编织细砾 + 照料走道微磨浅）
        const inMainPatio = inRoundedRect(wx, wy, 78, 79, 245, 193, 6)
        const inLeftPad = inRoundedRect(wx, wy, 16, 123, 76, 150, 4)
        const inRightPad = inRoundedRect(wx, wy, 249, 125, 304, 150, 4)
        if (inMainPatio || inLeftPad || inRightPad) {
          const grain = nFine * 0.65 + nMid * 0.35
          // 照料动线（两排花床上下与中间过道）略微踩磨泛浅，更有生活轨迹
          const walkway =
            (wy >= 84 && wy <= 93) ||
            (wy >= 131 && wy <= 139) ||
            (wy >= 179 && wy <= 190) ||
            (Math.abs(wx - 137) <= 4 && wy >= 86 && wy <= 186) ||
            (Math.abs(wx - 187) <= 4 && wy >= 86 && wy <= 186)
          const gVal = grain + (walkway ? 0.16 : 0)
          if (gVal > 0.76 + (bayer - 0.5) * 0.14) rgb = PAL.gravelHi
          else if (gVal > 0.48 + (bayer - 0.5) * 0.14) rgb = PAL.gravelWarm
          else if (gVal > 0.22 + (bayer - 0.5) * 0.14) rgb = PAL.gravelMid
          else rgb = PAL.gravelShade
        }

        // 6. 克制的真实遮挡物落地影（草地清澈翠绿影，石面温润暖灰影，绝不发黑发脏）
        const shade = gardenShadowAt(wx, wy)
        if (shade > 0) {
          const shadeTint: Rgb = (inMainPatio || inLeftPad || inRightPad) ? [126, 114, 92] : [54, 106, 64]
          rgb = lerpRgb(rgb, shadeTint, shade)
        }
      }

      const idx = (cy * GARDEN_CANVAS_W + cx) * 4
      data[idx] = rgb[0]
      data[idx + 1] = rgb[1]
      data[idx + 2] = rgb[2]
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, top: string, mid: string, shade: string): void {
  const h = Math.floor(w / 2)
  px(ctx, x - Math.floor(w * 0.28), y - 7, Math.floor(w * 0.42), 2, top)
  px(ctx, x - h + 6, y - 5, w - 12, 3, top)
  px(ctx, x - h + 3, y - 3, w - 6, 4, mid)
  px(ctx, x - h, y, w, 3, mid)
  px(ctx, x - h + 2, y + 3, w - 4, 2, shade)
  // 像素羽化云缘高光点
  px(ctx, x - h + 4, y - 4, 2, 1, top)
  px(ctx, x + h - 8, y - 4, 2, 1, top)
}

function drawCrescentMoon(ctx: CanvasRenderingContext2D, mx: number, my: number, night: number): void {
  const glow = `rgba(255, 236, 178, ${(night * 0.20).toFixed(2)})`
  const hi = `rgba(255, 248, 214, ${(night * 0.96).toFixed(2)})`
  for (let dy = -9; dy <= 9; dy++) {
    const hw = Math.floor(9 * Math.sqrt(Math.max(0, 1 - (dy * dy) / 81)))
    if (hw > 0) px(ctx, mx - hw, my + dy, hw * 2, 1, glow)
  }
  for (const [dy, dx, w] of [
    [-5, -1, 4], [-4, -3, 4], [-3, -4, 3], [-2, -5, 3], [-1, -5, 2],
    [0, -5, 2], [1, -5, 3], [2, -4, 3], [3, -3, 4], [4, -1, 4],
  ] as const) {
    px(ctx, mx + dx, my + dy, w, 1, hi)
  }
}

function drawCurbStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alt: boolean): void {
  px(ctx, x, y + 1, w, h, '#998f76')
  px(ctx, x, y, w - 1, h - 1, alt ? '#dfd7bc' : '#d2cab0')
  px(ctx, x + 1, y, Math.max(1, w - 3), 1, '#f4eed9')
}

function drawWornFlagstone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, warm: boolean): void {
  px(ctx, x, y + 1, w, h, '#a89b7e')
  px(ctx, x, y, w - 1, h - 1, warm ? '#e5ddc2' : '#d8d0b5')
  px(ctx, x + 1, y, Math.max(2, w - 3), 1, '#f7f1de')
  if (w >= 14) px(ctx, x + Math.floor(w * 0.45), y + Math.floor(h / 2), 2, 1, '#c4ba9d')
}

function drawHydrangeaBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, bloom: string): void {
  // 紧凑草绿落影
  px(ctx, x + 2, y + 8, w - 4, 2, 'rgba(42, 78, 44, 0.24)')
  // 多层圆润灌木叶团（告别生硬矩形块）
  px(ctx, x + 1, y + 3, w - 2, 6, '#396e3b')
  px(ctx, x, y + 4, w, 4, '#396e3b')
  px(ctx, x + 2, y + 1, w - 4, 6, '#56964b')
  px(ctx, x + 4, y, w - 8, 4, '#79b85c')
  px(ctx, x + 6, y, Math.max(4, w - 14), 2, '#9ed172')
  // 圆润绣球花簇（深底 + 主瓣 + 亮顶）
  for (let bx = x + 3; bx < x + w - 5; bx += 7) {
    const by = y + ((bx & 1) === 0 ? 1 : 3)
    px(ctx, bx, by + 1, 4, 2, '#4c6d56')
    px(ctx, bx, by, 4, 3, bloom)
    px(ctx, bx + 1, by, 2, 1, '#fffaf0')
  }
}

function drawGardenTuft(ctx: CanvasRenderingContext2D, x: number, y: number, sunny: boolean): void {
  const deep = sunny ? '#6da856' : '#5e994e'
  const mid = sunny ? '#91c96c' : '#7cb85e'
  const hi = sunny ? '#bce084' : '#a2d476'
  px(ctx, x, y + 1, 1, 2, deep)
  px(ctx, x + 2, y, 1, 3, deep)
  px(ctx, x + 4, y + 1, 1, 2, deep)
  px(ctx, x, y, 1, 1, mid)
  px(ctx, x + 2, y - 1, 1, 2, hi)
  px(ctx, x + 4, y, 1, 1, mid)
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

/** 绘制海风花圃完整像素编织地形层（天空云月 + 远海 + 像素编织草坡 + 碎石石缘庭院 + 磨旧花径 + 花境）。 */
export function paintGardenGround(ctx: CanvasRenderingContext2D, hour: number): void {
  bakePixelWeaveTerrain(ctx, hour)
  const mood = seasideMoodAt(hour)

  // 1. 像素云朵 / 夜空弯月与星尘
  if (mood.night < 0.65) {
    const top = mood.dusk > 0.25 ? '#ffe7c4' : '#fffdf6'
    const mid = mood.dusk > 0.25 ? '#f5b89e' : '#edf6ff'
    const shade = mood.dusk > 0.25 ? '#be8494' : '#c4dcf2'
    for (const [cx, cy, cw] of [
      [-58, -14, 42], [28, -22, 48], [134, -30, 56], [244, -18, 46], [344, -24, 42],
      [74, 8, 34], [286, 10, 32],
    ] as const) {
      drawCloud(ctx, cx, cy, cw, top, mid, shade)
    }
  }
  if (mood.night > 0.2) {
    drawCrescentMoon(ctx, 278, 14, mood.night)
    for (let i = 0; i < 36; i++) {
      const sx = -96 + ((i * 59 + 17) % (GARDEN_CANVAS_W - 24))
      const sy = -130 + ((i * 23 + 11) % 152)
      const big = i % 5 === 0
      px(ctx, sx, sy, big ? 2 : 1, big ? 2 : 1, `rgba(255, 250, 228, ${(mood.night * (big ? 0.85 : 0.55)).toFixed(2)})`)
    }
  }

  // 2. 远海小岛剪影与柔和海面微光
  const isleCol = mixHex(toHex(mood.seaFar), toHex(mood.skyHorizon), 0.16)
  px(ctx, 24, 32, 26, 2, isleCol)
  px(ctx, 30, 30, 14, 2, isleCol)
  px(ctx, 272, 33, 20, 2, isleCol)
  const glint = mixHex(toHex(mood.foam), toHex(mood.seaNear), 0.24)
  for (let row = 0; row < 4; row++) {
    const span = 18 + row * 8
    px(ctx, 160 - span / 2, 38 + row * 4, span, 1, glint)
  }
  for (let sx = -92; sx < GARDEN_W + GARDEN_BLEED_X - 10; sx += 30) {
    px(ctx, sx, 40 + (Math.abs(sx) % 3), 8, 1, glint)
    px(ctx, sx + 12, 48 + (Math.abs(sx) % 2), 6, 1, toHex(mood.foam))
  }

  // 3. 庭院外围逐块手砌暖青石矮缘（取代呆板直线框，四角与出入口自然留口）
  for (let x = 84, idx = 0; x <= 232; x += 12, idx++) {
    drawCurbStone(ctx, x, 77, 10, 4, idx % 2 === 0)
    if (x < 144 || x > 170) drawCurbStone(ctx, x, 191, 10, 4, idx % 2 === 1)
  }
  for (let y = 85, idx = 0; y <= 181; y += 11, idx++) {
    if (y < 126 || y > 144) {
      drawCurbStone(ctx, 76, y, 4, 9, idx % 2 === 0)
      drawCurbStone(ctx, 243, y, 4, 9, idx % 2 === 1)
    }
  }
  // 庭院石缝间克制的零星小苔草点缀
  for (const [mx, my] of [[82, 80], [239, 81], [82, 189], [238, 189], [146, 193], [174, 193]] as const) {
    px(ctx, mx, my, 2, 1, '#6aa654')
    px(ctx, mx + 1, my - 1, 1, 1, '#98cf70')
  }

  // 4. 庭院内外手工铺装磨旧步石（南北照料径 + 左右侧联 + 南向入园花径）
  for (const [sx, sy, sw, sh, warm] of [
    [104, 83, 16, 5, false], [129, 84, 14, 5, true], [153, 82, 18, 6, false], [181, 84, 14, 5, true], [204, 83, 16, 5, false],
    [72, 134, 11, 5, true], [239, 134, 11, 5, true],
    [102, 186, 18, 5, false], [128, 187, 16, 5, true], [153, 187, 19, 6, false], [182, 187, 16, 5, true], [206, 186, 18, 5, false],
    // 南向土径嵌石（顺着小径自然蜿蜒延伸至底缘，手机端视野同样连贯完整）
    [152, 202, 21, 7, false], [157, 216, 17, 6, true], [153, 230, 20, 7, false],
    [158, 245, 16, 6, true], [154, 260, 19, 7, false], [151, 276, 17, 6, true],
    [149, 293, 18, 6, false], [151, 311, 16, 6, true], [154, 330, 17, 6, false],
    [157, 350, 16, 6, true], [154, 372, 17, 6, false],
  ] as const) {
    drawWornFlagstone(ctx, sx, sy, sw, sh, warm)
  }

  // 5. 沿栅栏脚部的茂密海风绣球花灌木丛
  for (const [bx, by, bw, col] of [
    [-92, 61, 30, '#a8d5f7'], [-46, 60, 34, '#f4a8be'], [-4, 62, 26, '#fff3cf'],
    [28, 61, 30, '#a8d5f7'], [264, 61, 30, '#f4a8be'], [304, 62, 28, '#a8d5f7'],
    [344, 60, 34, '#fff3cf'], [388, 61, 30, '#f4a8be'],
  ] as const) {
    drawHydrangeaBush(ctx, bx, by, bw, col)
  }

  // 6. 薰衣草、野花群落与轻盈阳光草簇（延续主岛的疏密节奏与克制美学）
  for (const [lx, ly] of [
    [131, 204], [139, 211], [186, 205], [194, 212],
    [134, 236], [190, 238], [67, 177], [250, 177],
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
  for (const [tx, ty, sunny] of [
    [-66, 94, false], [-22, 134, true], [-44, 224, false],
    [12, 160, true], [48, 196, true], [96, 238, true], [116, 274, false],
    [226, 236, true], [208, 272, false], [278, 196, true], [308, 154, true],
    [346, 94, false], [378, 144, false], [356, 240, false],
    [76, 266, false], [244, 268, false], [108, 336, false], [220, 338, false],
  ] as const) {
    drawGardenTuft(ctx, tx, ty, sunny)
  }
}
