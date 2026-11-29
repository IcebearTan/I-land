import Phaser from 'phaser'
import { mixHex, mixRgb, seasideMoodAt, toHex } from './seasidePalette'

/** 海风花圃 16-bit 核心箱庭尺寸（320×240）与无黑边无缝延展画布（520×380）。 */
export const GARDEN_W = 320
export const GARDEN_H = 240
export const GARDEN_BLEED_X = 120
export const GARDEN_BLEED_TOP = 260
export const GARDEN_BLEED_BOTTOM = 260
export const GARDEN_CANVAS_W = GARDEN_W + GARDEN_BLEED_X * 2
export const GARDEN_CANVAS_H = GARDEN_H + GARDEN_BLEED_TOP + GARDEN_BLEED_BOTTOM
export const GARDEN_BG_KEY = 'garden-diorama-bg-v2'

export interface GardenBedAnchor {
  slot: number
  /** 高架木花床中心 X/Y（相对 320×240 核心坐标系） */
  x: number
  y: number
  /** 人物站立照料的落脚点与朝向 */
  standX: number
  standY: number
  face: 'up' | 'down'
}

/** 2 行 × 3 列（6 格）雕花橡木高架种植床布局；上排从上方草径俯看，下排从下方石径照料，绝不压花床。 */
export const GARDEN_BEDS: readonly GardenBedAnchor[] = [
  { slot: 0, x: 112, y: 112, standX: 112, standY: 85, face: 'down' },
  { slot: 1, x: 162, y: 112, standX: 162, standY: 85, face: 'down' },
  { slot: 2, x: 212, y: 112, standX: 212, standY: 85, face: 'down' },
  { slot: 3, x: 112, y: 158, standX: 112, standY: 194, face: 'up' },
  { slot: 4, x: 162, y: 158, standX: 162, standY: 194, face: 'up' },
  { slot: 5, x: 212, y: 158, standX: 212, standY: 194, face: 'up' },
]

export const GARDEN_PROPS = {
  benchLantern: { x: 34, y: 108 },
  vase: { x: 58, y: 111 },
  bouquetBasket: { x: 274, y: 120 },
  basketCandle: { x: 290, y: 114 },
  playerIdle: { x: 162, y: 196 },
  bulbs: [
    { x: 96, y: 62 },
    { x: 128, y: 57 },
    { x: 160, y: 55 },
    { x: 192, y: 57 },
    { x: 224, y: 62 },
  ] as const,
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

function drawOakBed(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const x = cx - 21
  const y = cy - 16
  px(ctx, x + 2, y + 32, 40, 3, 'rgba(34, 52, 30, 0.34)')
  px(ctx, x, y, 42, 32, '#4a2918')
  px(ctx, x + 1, y + 1, 40, 30, '#8f5b36')
  px(ctx, x + 1, y + 1, 40, 3, '#c8925a')
  px(ctx, x + 1, y + 1, 3, 28, '#b57c46')
  px(ctx, x + 1, y + 28, 40, 3, '#693e22')
  for (const [nx, ny] of [[x + 2, y + 2], [x + 38, y + 2], [x + 2, y + 28], [x + 38, y + 28]]) {
    px(ctx, nx, ny, 2, 2, '#422414')
    px(ctx, nx, ny, 1, 1, '#e6be83')
  }
  px(ctx, x + 4, y + 4, 34, 24, '#7d4d2e')
  px(ctx, x + 4, y + 4, 34, 2, '#5c361e')
  for (let row = 0; row < 4; row++) {
    const ry = y + 8 + row * 5
    px(ctx, x + 6, ry, 30, 1, '#98633e')
    px(ctx, x + 7, ry + 2, 28, 1, '#663c22')
  }
}

function drawWorkbench(ctx: CanvasRenderingContext2D): void {
  const x = 20
  const y = 112
  px(ctx, x + 2, y + 30, 48, 4, 'rgba(30, 46, 26, 0.36)')
  px(ctx, x + 3, y + 12, 5, 19, '#5e361d')
  px(ctx, x + 44, y + 12, 5, 19, '#5e361d')
  px(ctx, x + 6, y + 22, 40, 4, '#784828')
  px(ctx, x, y, 52, 13, '#4a2918')
  px(ctx, x + 1, y + 1, 50, 11, '#a97144')
  px(ctx, x + 1, y + 1, 50, 2, '#d9a76c')
  px(ctx, x + 1, y + 10, 50, 2, '#734525')
  // 铜洒水壶
  px(ctx, x + 11, y + 17, 10, 8, '#54321c')
  px(ctx, x + 12, y + 18, 8, 6, '#c4864b')
  px(ctx, x + 12, y + 18, 8, 2, '#ebb473')
  px(ctx, x + 20, y + 19, 4, 2, '#d69959')
  px(ctx, x + 9, y + 19, 3, 4, '#9e6433')
  // 种子麻袋
  px(ctx, x + 28, y + 16, 11, 9, '#6e4e35')
  px(ctx, x + 29, y + 17, 9, 7, '#d9be91')
  px(ctx, x + 31, y + 15, 5, 2, '#bfa071')
  px(ctx, x + 30, y + 18, 7, 1, '#9c5a3c')
  // 黄铜提灯
  const lx = GARDEN_PROPS.benchLantern.x
  const ly = GARDEN_PROPS.benchLantern.y
  px(ctx, lx - 4, ly - 5, 9, 12, '#3d2415')
  px(ctx, lx - 3, ly - 4, 7, 2, '#c78c46')
  px(ctx, lx - 2, ly - 2, 5, 6, '#ffde8a')
  px(ctx, lx - 1, ly - 1, 3, 4, '#fff6d6')
  px(ctx, lx - 3, ly + 4, 7, 2, '#8c562c')
  // 陶土展示花瓶
  const vx = GARDEN_PROPS.vase.x
  const vy = GARDEN_PROPS.vase.y
  px(ctx, vx - 4, vy - 1, 9, 9, '#5e2e1d')
  px(ctx, vx - 3, vy, 7, 7, '#c76c4a')
  px(ctx, vx - 3, vy, 2, 6, '#e3906b')
  px(ctx, vx - 2, vy - 3, 5, 3, '#b55c3c')
  px(ctx, vx - 3, vy - 4, 7, 2, '#e3906b')
}

function drawBouquetCorner(ctx: CanvasRenderingContext2D): void {
  const x = 256
  const y = 118
  px(ctx, x + 2, y + 26, 40, 4, 'rgba(30, 46, 26, 0.34)')
  px(ctx, x + 3, y + 10, 4, 17, '#5e361d')
  px(ctx, x + 37, y + 10, 4, 17, '#5e361d')
  px(ctx, x, y, 44, 11, '#4a2918')
  px(ctx, x + 1, y + 1, 42, 9, '#a97144')
  px(ctx, x + 1, y + 1, 42, 2, '#d9a76c')
  const bx = GARDEN_PROPS.bouquetBasket.x
  const by = GARDEN_PROPS.bouquetBasket.y
  px(ctx, bx - 9, by - 5, 18, 10, '#5c381f')
  px(ctx, bx - 8, by - 4, 16, 8, '#c9975b')
  px(ctx, bx - 8, by - 4, 16, 2, '#e8be82')
  for (let i = -6; i <= 5; i += 4) px(ctx, bx + i, by - 2, 2, 5, '#9e6c3b')
  px(ctx, bx - 6, by - 11, 12, 2, '#7d4e2a')
  px(ctx, bx - 7, by - 9, 2, 5, '#7d4e2a')
  px(ctx, bx + 5, by - 9, 2, 5, '#7d4e2a')
  const cx = GARDEN_PROPS.basketCandle.x
  const cy = GARDEN_PROPS.basketCandle.y
  px(ctx, cx - 2, cy - 1, 5, 6, '#5c4132')
  px(ctx, cx - 1, cy, 3, 4, '#fff0c2')
  px(ctx, cx, cy - 2, 1, 2, '#ffcf66')
}

function drawPergola(ctx: CanvasRenderingContext2D): void {
  // 栅栏无缝延展至左右出血区
  for (let fx = -GARDEN_BLEED_X + 6; fx < GARDEN_W + GARDEN_BLEED_X - 6; fx += 14) {
    px(ctx, fx, 52, 4, 16, '#6e4529')
    px(ctx, fx, 51, 3, 14, '#e6ca9a')
    px(ctx, fx, 51, 1, 13, '#fdf3dc')
  }
  px(ctx, -GARDEN_BLEED_X, 56, GARDEN_CANVAS_W, 2, '#b5865b')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 2, '#8a5a38')

  // 中央原木花棚拱门
  px(ctx, 84, 30, 8, 42, '#59331c')
  px(ctx, 85, 30, 6, 41, '#9c663b')
  px(ctx, 85, 30, 2, 40, '#c78f58')
  px(ctx, 228, 30, 8, 42, '#59331c')
  px(ctx, 229, 30, 6, 41, '#9c663b')
  px(ctx, 229, 30, 2, 40, '#c78f58')
  px(ctx, 76, 24, 168, 9, '#4a2918')
  px(ctx, 77, 25, 166, 7, '#a86e40')
  px(ctx, 77, 25, 166, 2, '#d9a468')
  for (let gx = 92; gx <= 224; gx += 16) px(ctx, gx, 33, 2, 8, '#734424')

  for (const [vx, vy, r] of [
    [88, 26, 8], [104, 24, 7], [126, 26, 6], [156, 24, 7], [186, 26, 7], [212, 24, 8], [230, 28, 7],
    [85, 40, 5], [232, 42, 5],
  ] as const) {
    px(ctx, vx - r, vy, r * 2, 5, '#3b6b3a')
    px(ctx, vx - r + 1, vy - 1, r * 2 - 2, 4, '#5a944a')
    px(ctx, vx - r + 2, vy - 1, Math.max(2, r), 2, '#86bf62')
  }
  for (const [fx, fy, col] of [
    [94, 26, '#f294a8'], [114, 28, '#ffe194'], [148, 26, '#f294a8'],
    [176, 27, '#fff5dc'], [208, 25, '#f294a8'], [226, 32, '#ffe194'],
  ] as const) {
    px(ctx, fx, fy, 3, 3, col)
    px(ctx, fx + 1, fy + 1, 1, 1, '#fff8e8')
  }
  for (let i = 0; i < GARDEN_PROPS.bulbs.length - 1; i++) {
    const a = GARDEN_PROPS.bulbs[i], b = GARDEN_PROPS.bulbs[i + 1]
    for (let s = 0; s <= 12; s++) {
      const t = s / 12
      const sx = a.x + (b.x - a.x) * t
      const sy = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 3
      px(ctx, sx, sy - 2, 1, 1, '#4a2d1b')
    }
  }
  for (const b of GARDEN_PROPS.bulbs) {
    px(ctx, b.x - 1, b.y - 2, 3, 2, '#5c381f')
    px(ctx, b.x - 1, b.y, 3, 3, '#ffe28f')
    px(ctx, b.x, b.y, 1, 2, '#fffaf0')
  }
}

/** 烘焙海风花圃无缝延展 16-bit 像素底图（无蓝边黑边，宽屏与竖屏手机皆自然铺满）。 */
export function paintGardenBackdrop(scene: Phaser.Scene, hour: number): void {
  const tex = (
    scene.textures.exists(GARDEN_BG_KEY)
      ? scene.textures.get(GARDEN_BG_KEY)
      : scene.textures.createCanvas(GARDEN_BG_KEY, GARDEN_CANVAS_W, GARDEN_CANVAS_H)
  ) as Phaser.Textures.CanvasTexture
  const ctx = tex.getContext()
  const mood = seasideMoodAt(hour)

  // 1. 延展天空（y = -70..40）
  for (let y = -GARDEN_BLEED_TOP; y < 40; y += 2) {
    const t = Math.max(0, Math.min(1, (y + GARDEN_BLEED_TOP) / (GARDEN_BLEED_TOP + 40)))
    const col = t < 0.55
      ? mixRgb(mood.skyTop, mood.skyMid, t / 0.55)
      : mixRgb(mood.skyMid, mood.skyHorizon, (t - 0.55) / 0.45)
    px(ctx, -GARDEN_BLEED_X, y, GARDEN_CANVAS_W, 2, col)
  }
  // 夜晚点缀柔和星点在顶部天空出血区
  if (mood.night > 0.25) {
    for (let i = 0; i < 24; i++) {
      const sx = -84 + ((i * 53) % (GARDEN_CANVAS_W - 24))
      const sy = -62 + ((i * 19) % 72)
      px(ctx, sx, sy, i % 4 === 0 ? 2 : 1, 1, `rgba(255, 248, 224, ${(mood.night * 0.78).toFixed(2)})`)
    }
  }
  // 远方海面带（y = 36..54）
  px(ctx, -GARDEN_BLEED_X, 36, GARDEN_CANVAS_W, 9, toHex(mood.seaFar))
  px(ctx, -GARDEN_BLEED_X, 45, GARDEN_CANVAS_W, 9, toHex(mood.seaMid))
  for (let sx = -88; sx < GARDEN_W + GARDEN_BLEED_X - 12; sx += 28) {
    px(ctx, sx, 40 + (Math.abs(sx) % 3), 8, 1, mixHex(toHex(mood.foam), toHex(mood.seaNear), 0.35))
  }

  // 2. 延展星露谷草坪（y = 54..310）
  px(ctx, -GARDEN_BLEED_X, 54, GARDEN_CANVAS_W, GARDEN_H + GARDEN_BLEED_BOTTOM - 54, '#6da856')
  px(ctx, -GARDEN_BLEED_X, 54, GARDEN_CANVAS_W, 4, '#568d46')
  for (let gy = 64; gy < GARDEN_H + GARDEN_BLEED_BOTTOM - 6; gy += 14) {
    for (let gx = -90 + (gy % 12); gx < GARDEN_W + GARDEN_BLEED_X - 8; gx += 22) {
      px(ctx, gx, gy, 5, 2, '#60994b')
      px(ctx, gx + 2, gy - 1, 2, 1, '#82bf64')
    }
  }

  // 3. 庭院石板小径（上排草径 + 侧边通往园艺台/邮花篮 + 下排石径）
  const stones: Array<[number, number, number, number]> = [
    [104, 80, 18, 7], [130, 81, 16, 7], [154, 79, 20, 8], [182, 81, 16, 7], [204, 80, 18, 7],
    [80, 132, 14, 7], [228, 132, 14, 7],
    [104, 190, 22, 8], [134, 192, 20, 8], [160, 190, 24, 8], [190, 192, 22, 8], [220, 188, 18, 8],
    [152, 206, 22, 8], [156, 220, 18, 8], [154, 236, 20, 8],
  ]
  for (const [sx, sy, sw, sh] of stones) {
    px(ctx, sx, sy + 1, sw, sh, '#8d8771')
    px(ctx, sx, sy, sw - 1, sh - 2, '#cfc8ae')
    px(ctx, sx + 1, sy, sw - 4, 2, '#e8e2cb')
  }

  // 4. 花棚拱门 + 2x3 高架木花床 + 左侧园艺台 + 右侧邮花篮
  drawPergola(ctx)
  for (const bed of GARDEN_BEDS) drawOakBed(ctx, bed.x, bed.y)
  drawWorkbench(ctx)
  drawBouquetCorner(ctx)

  // 5. 四周与出血区柔和灌木野花，让宽屏边缘同样生动
  for (const [cx, cy, col] of [
    [-46, 108, '#ffe082'], [-26, 174, '#f498ab'], [-64, 150, '#fff7dc'],
    [18, 82, '#ffe082'], [34, 198, '#f498ab'], [64, 208, '#fff7dc'],
    [282, 82, '#a9d4f5'], [278, 196, '#ffe082'], [298, 182, '#f498ab'],
    [348, 112, '#ffe082'], [364, 168, '#a9d4f5'], [342, 206, '#fff7dc'],
  ] as const) {
    px(ctx, cx - 2, cy + 2, 6, 3, '#487c40')
    px(ctx, cx, cy, 3, 3, col)
  }

  tex.refresh()
}
