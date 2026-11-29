import Phaser from 'phaser'
import { mixHex, mixRgb, seasideMoodAt, toHex } from './seasidePalette'

/** 海风花圃 16-bit 固定箱庭尺寸（320×240，与看海/星光阁楼同级精致像素密度）。 */
export const GARDEN_W = 320
export const GARDEN_H = 240
export const GARDEN_BG_KEY = 'garden-diorama-bg'

export interface GardenBedAnchor {
  slot: number
  /** 高架木花床中心 X/Y */
  x: number
  y: number
  /** 人物站立照料的落脚点 */
  standX: number
  standY: number
}

/** 2 行 × 3 列（6 格）雕花橡木高架种植床布局；留足上下左右边缘给轻 UI 与自然景物。 */
export const GARDEN_BEDS: readonly GardenBedAnchor[] = [
  { slot: 0, x: 112, y: 120, standX: 112, standY: 146 },
  { slot: 1, x: 162, y: 120, standX: 162, standY: 146 },
  { slot: 2, x: 212, y: 120, standX: 212, standY: 146 },
  { slot: 3, x: 112, y: 168, standX: 112, standY: 196 },
  { slot: 4, x: 162, y: 168, standX: 162, standY: 196 },
  { slot: 5, x: 212, y: 168, standX: 212, standY: 196 },
]

export const GARDEN_PROPS = {
  benchLantern: { x: 31, y: 114 },
  vase: { x: 56, y: 117 },
  bouquetBasket: { x: 274, y: 126 },
  basketCandle: { x: 290, y: 120 },
  playerIdle: { x: 162, y: 204 },
  bulbs: [
    { x: 96, y: 66 },
    { x: 128, y: 61 },
    { x: 160, y: 59 },
    { x: 192, y: 61 },
    { x: 224, y: 66 },
  ] as const,
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

function drawOakBed(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const x = cx - 21
  const y = cy - 16
  // 投影
  px(ctx, x + 2, y + 32, 40, 3, 'rgba(34, 52, 30, 0.34)')
  // 橡木外框（星露谷深棕描边 + 暖木顶面 + 斜面高光）
  px(ctx, x, y, 42, 32, '#4a2918')
  px(ctx, x + 1, y + 1, 40, 30, '#8f5b36')
  px(ctx, x + 1, y + 1, 40, 3, '#c8925a')
  px(ctx, x + 1, y + 1, 3, 28, '#b57c46')
  px(ctx, x + 1, y + 28, 40, 3, '#693e22')
  // 四角铆钉
  for (const [nx, ny] of [[x + 2, y + 2], [x + 38, y + 2], [x + 2, y + 28], [x + 38, y + 28]]) {
    px(ctx, nx, ny, 2, 2, '#422414')
    px(ctx, nx, ny, 1, 1, '#e6be83')
  }
  // 翻松的肥沃壤土（4 行细耕沟）
  px(ctx, x + 4, y + 4, 34, 24, '#7d4d2e')
  px(ctx, x + 4, y + 4, 34, 2, '#5c361e')
  for (let row = 0; row < 4; row++) {
    const ry = y + 8 + row * 5
    px(ctx, x + 6, ry, 30, 1, '#98633e')
    px(ctx, x + 7, ry + 2, 28, 1, '#663c22')
  }
}

function drawWorkbench(ctx: CanvasRenderingContext2D): void {
  const x = 18
  const y = 118
  // 投影与桌腿
  px(ctx, x + 2, y + 30, 48, 4, 'rgba(30, 46, 26, 0.36)')
  px(ctx, x + 3, y + 12, 5, 19, '#5e361d')
  px(ctx, x + 44, y + 12, 5, 19, '#5e361d')
  px(ctx, x + 6, y + 22, 40, 4, '#784828')
  // 桌面
  px(ctx, x, y, 52, 13, '#4a2918')
  px(ctx, x + 1, y + 1, 50, 11, '#a97144')
  px(ctx, x + 1, y + 1, 50, 2, '#d9a76c')
  px(ctx, x + 1, y + 10, 50, 2, '#734525')
  // 铜洒水壶（左下层架）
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
  // 暖黄黄铜小提灯（桌面左侧）
  const lx = GARDEN_PROPS.benchLantern.x
  const ly = GARDEN_PROPS.benchLantern.y
  px(ctx, lx - 4, ly - 5, 9, 12, '#3d2415')
  px(ctx, lx - 3, ly - 4, 7, 2, '#c78c46')
  px(ctx, lx - 2, ly - 2, 5, 6, '#ffde8a')
  px(ctx, lx - 1, ly - 1, 3, 4, '#fff6d6')
  px(ctx, lx - 3, ly + 4, 7, 2, '#8c562c')
  // 陶土展示花瓶（桌面右侧，实际花朵由 GardenScene 动态插在瓶口）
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
  const y = 124
  // 木质邮花桌
  px(ctx, x + 2, y + 26, 40, 4, 'rgba(30, 46, 26, 0.34)')
  px(ctx, x + 3, y + 10, 4, 17, '#5e361d')
  px(ctx, x + 37, y + 10, 4, 17, '#5e361d')
  px(ctx, x, y, 44, 11, '#4a2918')
  px(ctx, x + 1, y + 1, 42, 9, '#a97144')
  px(ctx, x + 1, y + 1, 42, 2, '#d9a76c')
  // 编织邮花篮
  const bx = GARDEN_PROPS.bouquetBasket.x
  const by = GARDEN_PROPS.bouquetBasket.y
  px(ctx, bx - 9, by - 5, 18, 10, '#5c381f')
  px(ctx, bx - 8, by - 4, 16, 8, '#c9975b')
  px(ctx, bx - 8, by - 4, 16, 2, '#e8be82')
  for (let i = -6; i <= 5; i += 4) px(ctx, bx + i, by - 2, 2, 5, '#9e6c3b')
  // 篮柄
  px(ctx, bx - 6, by - 11, 12, 2, '#7d4e2a')
  px(ctx, bx - 7, by - 9, 2, 5, '#7d4e2a')
  px(ctx, bx + 5, by - 9, 2, 5, '#7d4e2a')
  // 桌边小玻璃烛杯
  const cx = GARDEN_PROPS.basketCandle.x
  const cy = GARDEN_PROPS.basketCandle.y
  px(ctx, cx - 2, cy - 1, 5, 6, '#5c4132')
  px(ctx, cx - 1, cy, 3, 4, '#fff0c2')
  px(ctx, cx, cy - 2, 1, 2, '#ffcf66')
}

function drawPergola(ctx: CanvasRenderingContext2D): void {
  // 后方矮木栅栏
  for (let fx = 8; fx < GARDEN_W - 8; fx += 14) {
    px(ctx, fx, 56, 4, 16, '#6e4529')
    px(ctx, fx, 55, 3, 14, '#e6ca9a')
    px(ctx, fx, 55, 1, 13, '#fdf3dc')
  }
  px(ctx, 8, 60, GARDEN_W - 16, 2, '#b5865b')
  px(ctx, 8, 66, GARDEN_W - 16, 2, '#8a5a38')

  // 中央原木花棚拱门
  px(ctx, 84, 34, 8, 42, '#59331c')
  px(ctx, 85, 34, 6, 41, '#9c663b')
  px(ctx, 85, 34, 2, 40, '#c78f58')
  px(ctx, 228, 34, 8, 42, '#59331c')
  px(ctx, 229, 34, 6, 41, '#9c663b')
  px(ctx, 229, 34, 2, 40, '#c78f58')
  // 横梁与花架格子
  px(ctx, 76, 28, 168, 9, '#4a2918')
  px(ctx, 77, 29, 166, 7, '#a86e40')
  px(ctx, 77, 29, 166, 2, '#d9a468')
  for (let gx = 92; gx <= 224; gx += 16) {
    px(ctx, gx, 37, 2, 8, '#734424')
  }
  // 爬藤绿叶与小蔷薇点缀
  for (const [vx, vy, r] of [
    [88, 30, 8], [104, 28, 7], [126, 30, 6], [156, 28, 7], [186, 30, 7], [212, 28, 8], [230, 32, 7],
    [85, 44, 5], [232, 46, 5],
  ]) {
    px(ctx, vx - r, vy, r * 2, 5, '#3b6b3a')
    px(ctx, vx - r + 1, vy - 1, r * 2 - 2, 4, '#5a944a')
    px(ctx, vx - r + 2, vy - 1, Math.max(2, r), 2, '#86bf62')
  }
  for (const [fx, fy, col] of [
    [94, 30, '#f294a8'], [114, 32, '#ffe194'], [148, 30, '#f294a8'],
    [176, 31, '#fff5dc'], [208, 29, '#f294a8'], [226, 36, '#ffe194'],
  ] as const) {
    px(ctx, fx, fy, 3, 3, col)
    px(ctx, fx + 1, fy + 1, 1, 1, '#fff8e8')
  }
  // 垂挂暖黄串灯线与 5 颗小灯泡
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

/** 烘焙海风花圃 320×240 16-bit 像素底图（仅在时段量化变化时重绘，平时 0 Canvas2D 开销）。 */
export function paintGardenBackdrop(scene: Phaser.Scene, hour: number): void {
  const tex = (
    scene.textures.exists(GARDEN_BG_KEY)
      ? scene.textures.get(GARDEN_BG_KEY)
      : scene.textures.createCanvas(GARDEN_BG_KEY, GARDEN_W, GARDEN_H)
  ) as Phaser.Textures.CanvasTexture
  const ctx = tex.getContext()
  const mood = seasideMoodAt(hour)

  // 1. 顶部海天远景（y = 0..58）
  for (let y = 0; y < 44; y += 2) {
    const t = y / 44
    const col = t < 0.5
      ? mixRgb(mood.skyTop, mood.skyMid, t * 2)
      : mixRgb(mood.skyMid, mood.skyHorizon, (t - 0.5) * 2)
    px(ctx, 0, y, GARDEN_W, 2, col)
  }
  // 远方海面带（y = 40..58）
  px(ctx, 0, 40, GARDEN_W, 9, toHex(mood.seaFar))
  px(ctx, 0, 49, GARDEN_W, 9, toHex(mood.seaMid))
  for (let sx = 12; sx < GARDEN_W - 12; sx += 26) {
    px(ctx, sx, 44 + (sx % 3), 8, 1, mixHex(toHex(mood.foam), toHex(mood.seaNear), 0.35))
  }

  // 2. 庭院星露谷草坪（y = 58..240）
  px(ctx, 0, 58, GARDEN_W, GARDEN_H - 58, '#6da856')
  px(ctx, 0, 58, GARDEN_W, 4, '#568d46')
  // 草坪柔和层理与草叶簇
  for (let gy = 68; gy < GARDEN_H - 6; gy += 14) {
    for (let gx = 8 + (gy % 12); gx < GARDEN_W - 10; gx += 22) {
      px(ctx, gx, gy, 5, 2, '#60994b')
      px(ctx, gx + 2, gy - 1, 2, 1, '#82bf64')
    }
  }
  // 庭院石板小径（环绕花床，通向园艺台、邮花篮与归途）
  const stones: Array<[number, number, number, number]> = [
    [150, 76, 20, 8], [154, 88, 16, 7],
    [82, 140, 14, 7], [228, 140, 14, 7],
    [104, 196, 22, 9], [134, 198, 20, 8], [160, 196, 24, 9], [190, 198, 22, 8], [220, 194, 18, 8],
    [152, 212, 22, 9], [156, 226, 18, 8],
  ]
  for (const [sx, sy, sw, sh] of stones) {
    px(ctx, sx, sy + 1, sw, sh, '#8d8771')
    px(ctx, sx, sy, sw - 1, sh - 2, '#cfc8ae')
    px(ctx, sx + 1, sy, sw - 4, 2, '#e8e2cb')
  }

  // 3. 花棚拱门 + 2x3 高架木花床 + 左侧园艺台 + 右侧邮花篮
  drawPergola(ctx)
  for (const bed of GARDEN_BEDS) drawOakBed(ctx, bed.x, bed.y)
  drawWorkbench(ctx)
  drawBouquetCorner(ctx)

  // 4. 边角装饰野草与小花丛
  for (const [cx, cy, col] of [
    [18, 86, '#ffe082'], [34, 206, '#f498ab'], [64, 214, '#fff7dc'],
    [282, 86, '#a9d4f5'], [278, 204, '#ffe082'], [298, 188, '#f498ab'],
  ] as const) {
    px(ctx, cx - 2, cy + 2, 6, 3, '#487c40')
    px(ctx, cx, cy, 3, 3, col)
  }

  tex.refresh()
}
