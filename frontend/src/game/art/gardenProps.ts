import {
  GARDEN_BEDS,
  GARDEN_BLEED_TOP,
  GARDEN_BLEED_X,
  GARDEN_CANVAS_W,
  GARDEN_PROPS,
  GARDEN_W,
} from './gardenArt'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

/** 精致雕花橡木高架花床（含木板拼缝、角柱、黄铜铆钉、深润翻土垄沟）。 */
function drawOakBed(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const x = cx - 21
  const y = cy - 16
  // 地面软影
  px(ctx, x + 2, y + 32, 40, 3, 'rgba(66, 56, 38, 0.28)')
  // 橡木外框
  px(ctx, x, y, 42, 32, '#4a2918')
  px(ctx, x + 1, y + 1, 40, 30, '#96613a')
  px(ctx, x + 1, y + 1, 40, 3, '#d49d62')
  px(ctx, x + 1, y + 1, 3, 28, '#be854c')
  px(ctx, x + 1, y + 28, 40, 3, '#6d4023')
  // 外框木板接缝与精致角柱
  px(ctx, x + 14, y + 1, 1, 3, '#7b4c2b')
  px(ctx, x + 28, y + 1, 1, 3, '#7b4c2b')
  px(ctx, x + 16, y + 28, 1, 3, '#522e18')
  px(ctx, x + 26, y + 28, 1, 3, '#522e18')
  for (const [nx, ny] of [[x + 1, y + 1], [x + 38, y + 1], [x + 1, y + 28], [x + 38, y + 28]] as const) {
    px(ctx, nx, ny, 3, 3, '#522e19')
    px(ctx, nx + 1, ny + 1, 1, 1, '#f2ca82')
  }
  // 内部润土与翻土垄纹
  px(ctx, x + 4, y + 4, 34, 24, '#7d4d2e')
  px(ctx, x + 4, y + 4, 34, 2, '#5a341c')
  px(ctx, x + 4, y + 4, 2, 24, '#663c22')
  for (let row = 0; row < 4; row++) {
    const ry = y + 8 + row * 5
    px(ctx, x + 7, ry, 28, 1, '#9f6942')
    px(ctx, x + 8, ry + 2, 26, 1, '#61381f')
  }
}

/** 左侧精致园艺工作台（双层桌板 + 翻开图鉴本 + 铜洒水壶 + 种子麻袋 + 干花束 + 黄铜提灯 + 陶土花瓶）。 */
function drawWorkbench(ctx: CanvasRenderingContext2D): void {
  const x = 20
  const y = 112
  px(ctx, x + 2, y + 30, 48, 4, 'rgba(64, 54, 38, 0.28)')
  // 桌腿与下层置物搁板
  px(ctx, x + 3, y + 12, 5, 19, '#5e361d')
  px(ctx, x + 4, y + 13, 2, 17, '#8f5b36')
  px(ctx, x + 44, y + 12, 5, 19, '#5e361d')
  px(ctx, x + 45, y + 13, 2, 17, '#8f5b36')
  px(ctx, x + 6, y + 22, 40, 4, '#784828')
  px(ctx, x + 6, y + 22, 40, 1, '#a87043')
  // 橡木厚桌面
  px(ctx, x, y, 52, 13, '#4a2918')
  px(ctx, x + 1, y + 1, 50, 11, '#ae7546')
  px(ctx, x + 1, y + 1, 50, 2, '#e2b073')
  px(ctx, x + 1, y + 10, 50, 2, '#734525')
  px(ctx, x + 18, y + 3, 1, 7, '#8f5b36')
  px(ctx, x + 36, y + 3, 1, 7, '#8f5b36')

  // 桌面左侧翻开的《海风花谱》图鉴小册
  px(ctx, x + 20, y + 3, 12, 7, '#5c3720')
  px(ctx, x + 21, y + 4, 5, 5, '#fdf4dc')
  px(ctx, x + 27, y + 4, 4, 5, '#f6e7c6')
  px(ctx, x + 22, y + 5, 3, 1, '#c89b6e')
  px(ctx, x + 22, y + 7, 2, 1, '#7bb862')
  px(ctx, x + 28, y + 6, 2, 1, '#e88b9c')

  // 下层左：闪亮铜洒水壶
  px(ctx, x + 10, y + 16, 11, 8, '#52301a')
  px(ctx, x + 11, y + 17, 9, 6, '#c98a4d')
  px(ctx, x + 11, y + 17, 9, 2, '#f2be7a')
  px(ctx, x + 12, y + 17, 3, 1, '#fff0c4')
  px(ctx, x + 20, y + 18, 4, 2, '#dba05d')
  px(ctx, x + 23, y + 17, 2, 2, '#f2be7a')
  px(ctx, x + 8, y + 18, 3, 4, '#9e6433')

  // 下层右：捆绳种子麻袋 + 迷你陶土苗盆
  px(ctx, x + 27, y + 15, 11, 9, '#6e4e35')
  px(ctx, x + 28, y + 16, 9, 7, '#dec496')
  px(ctx, x + 30, y + 14, 5, 2, '#c7a876')
  px(ctx, x + 29, y + 17, 7, 1, '#a86042')
  px(ctx, x + 40, y + 18, 4, 5, '#c46848')
  px(ctx, x + 41, y + 16, 2, 2, '#78b85a')

  // 桌面黄铜玻璃提灯（对齐 GARDEN_PROPS.benchLantern）
  const lx = GARDEN_PROPS.benchLantern.x
  const ly = GARDEN_PROPS.benchLantern.y
  px(ctx, lx - 2, ly - 7, 5, 2, '#8c562c')
  px(ctx, lx - 4, ly - 5, 9, 12, '#3d2415')
  px(ctx, lx - 3, ly - 4, 7, 2, '#d4984e')
  px(ctx, lx - 2, ly - 2, 5, 6, '#ffe08e')
  px(ctx, lx - 1, ly - 1, 3, 4, '#fff8de')
  px(ctx, lx - 3, ly + 4, 7, 2, '#8c562c')

  // 桌面红陶展示花瓶（对齐 GARDEN_PROPS.vase）
  const vx = GARDEN_PROPS.vase.x
  const vy = GARDEN_PROPS.vase.y
  px(ctx, vx - 4, vy - 1, 9, 9, '#5e2e1d')
  px(ctx, vx - 3, vy, 7, 7, '#cc6f4c')
  px(ctx, vx - 3, vy, 2, 6, '#e89670')
  px(ctx, vx - 2, vy - 3, 5, 3, '#b85e3e')
  px(ctx, vx - 3, vy - 4, 7, 2, '#e89670')
}

/** 右侧邮花篮与花束包装台（双层台面 + 包装纸卷 + 格纹衬布藤编花篮 + 蜂蜡烛杯）。 */
function drawBouquetCorner(ctx: CanvasRenderingContext2D): void {
  const x = 256
  const y = 118
  px(ctx, x + 2, y + 26, 40, 4, 'rgba(64, 54, 38, 0.28)')
  px(ctx, x + 3, y + 10, 4, 17, '#5e361d')
  px(ctx, x + 4, y + 11, 2, 15, '#8f5b36')
  px(ctx, x + 37, y + 10, 4, 17, '#5e361d')
  px(ctx, x + 38, y + 11, 2, 15, '#8f5b36')
  // 下层包装纸卷与丝带轴
  px(ctx, x + 6, y + 20, 32, 3, '#784828')
  px(ctx, x + 9, y + 17, 12, 3, '#f6ead0')
  px(ctx, x + 10, y + 18, 10, 1, '#e898a8')
  px(ctx, x + 25, y + 16, 5, 4, '#f0a6b8')
  px(ctx, x + 31, y + 17, 4, 3, '#9ecdf0')
  // 桌面
  px(ctx, x, y, 44, 11, '#4a2918')
  px(ctx, x + 1, y + 1, 42, 9, '#ae7546')
  px(ctx, x + 1, y + 1, 42, 2, '#e2b073')
  px(ctx, x + 1, y + 8, 42, 2, '#734525')

  // 藤编带衬布邮花篮（对齐 GARDEN_PROPS.bouquetBasket）
  const bx = GARDEN_PROPS.bouquetBasket.x
  const by = GARDEN_PROPS.bouquetBasket.y
  px(ctx, bx - 9, by - 5, 18, 10, '#5c381f')
  px(ctx, bx - 8, by - 4, 16, 8, '#cf9c5f')
  px(ctx, bx - 8, by - 4, 16, 2, '#f5ebd4') // 奶油格纹衬布翻边
  px(ctx, bx - 6, by - 4, 3, 2, '#eba4b2')
  px(ctx, bx + 2, by - 4, 3, 2, '#eba4b2')
  for (let i = -6; i <= 5; i += 4) px(ctx, bx + i, by - 1, 2, 4, '#9e6c3b')
  px(ctx, bx - 6, by - 11, 12, 2, '#7d4e2a')
  px(ctx, bx - 5, by - 11, 10, 1, '#b8824c')
  px(ctx, bx - 7, by - 9, 2, 5, '#7d4e2a')
  px(ctx, bx + 5, by - 9, 2, 5, '#7d4e2a')

  // 陶瓷碟蜂蜡烛杯（对齐 GARDEN_PROPS.basketCandle）
  const cx = GARDEN_PROPS.basketCandle.x
  const cy = GARDEN_PROPS.basketCandle.y
  px(ctx, cx - 3, cy + 4, 7, 2, '#cfc3ae')
  px(ctx, cx - 2, cy - 1, 5, 6, '#5c4132')
  px(ctx, cx - 1, cy, 3, 4, '#fff2c8')
  px(ctx, cx, cy - 2, 1, 2, '#ffd068')
}

/** 临海白橡木栅栏 + 玫瑰紫藤木花棚拱门 + 5 颗暖色串灯。 */
function drawPergola(ctx: CanvasRenderingContext2D): void {
  // 无缝延展的白橡木栅栏（左右覆盖至出血边缘）
  for (let fx = -GARDEN_BLEED_X + 6; fx < GARDEN_W + GARDEN_BLEED_X - 6; fx += 14) {
    px(ctx, fx, 51, 5, 17, '#633d23')
    px(ctx, fx + 1, 50, 3, 16, '#ebd2a4')
    px(ctx, fx + 1, 50, 1, 15, '#fff6e0')
  }
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 3, '#a8794e')
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 1, '#e8c792')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 2, '#845634')

  // 中央原木花棚立柱 + 石质基座 + 斜向木撑
  for (const lx of [84, 228]) {
    px(ctx, lx - 1, 68, 10, 5, '#6e6858')
    px(ctx, lx, 68, 8, 3, '#c9c1a6')
    px(ctx, lx + 1, 68, 6, 1, '#ebe4cd')
    px(ctx, lx, 29, 8, 41, '#522f19')
    px(ctx, lx + 1, 29, 6, 40, '#9f683c')
    px(ctx, lx + 1, 29, 2, 39, '#d49c62')
  }
  // 左右角撑斜木
  px(ctx, 92, 34, 4, 3, '#7d4c2a')
  px(ctx, 92, 37, 2, 3, '#7d4c2a')
  px(ctx, 224, 34, 4, 3, '#7d4c2a')
  px(ctx, 226, 37, 2, 3, '#7d4c2a')

  // 顶部雕花横梁与椽木
  px(ctx, 74, 23, 172, 10, '#4a2918')
  px(ctx, 75, 24, 170, 8, '#ac7142')
  px(ctx, 75, 24, 170, 2, '#e2ac6e')
  px(ctx, 75, 30, 170, 2, '#784928')
  for (let gx = 92; gx <= 224; gx += 16) {
    px(ctx, gx, 33, 3, 7, '#6b3e20')
    px(ctx, gx, 33, 1, 6, '#a46c3e')
  }

  // 茂密攀援玫瑰与紫藤绿叶冠（含垂坠藤蔓）
  for (const [vx, vy, r] of [
    [88, 25, 10], [108, 23, 9], [130, 25, 8], [158, 23, 10], [188, 25, 9], [212, 23, 10], [231, 27, 9],
    [86, 39, 6], [232, 41, 6], [100, 32, 4], [218, 32, 4],
  ] as const) {
    px(ctx, vx - r, vy, r * 2, 6, '#396b3a')
    px(ctx, vx - r + 1, vy - 1, r * 2 - 2, 5, '#5a974b')
    px(ctx, vx - r + 2, vy - 1, Math.max(3, r), 2, '#8ac466')
  }
  // 轻柔下垂藤枝
  for (const [dx, dy, len] of [[96, 34, 8], [142, 33, 7], [178, 33, 8], [222, 34, 7]] as const) {
    px(ctx, dx, dy, 2, len, '#4b8244')
    px(ctx, dx, dy + 2, 1, Math.max(2, len - 3), '#7eb85e')
  }
  // 爬藤玫瑰与奶油花簇
  for (const [fx, fy, col] of [
    [92, 25, '#f496aa'], [114, 27, '#ffe294'], [134, 24, '#d3bef7'],
    [152, 25, '#f496aa'], [176, 26, '#fff6dc'], [196, 24, '#d3bef7'],
    [210, 25, '#f496aa'], [227, 31, '#ffe294'], [86, 40, '#f496aa'], [232, 42, '#fff6dc'],
  ] as const) {
    px(ctx, fx, fy, 3, 3, col)
    px(ctx, fx + 1, fy + 1, 1, 1, '#fffaf0')
  }

  // 自然垂挂的暖色串灯灯线与 5 颗玻璃小灯泡（与 GARDEN_PROPS.bulbs 对齐）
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
    px(ctx, b.x - 1, b.y, 3, 3, '#ffe494')
    px(ctx, b.x, b.y, 1, 2, '#fffcf2')
  }
}

/** 角落生活感小景：西南小陶盆组 & 东南木质花圃小木桶，让画面更有故事感。 */
function drawCornerAccents(ctx: CanvasRenderingContext2D): void {
  // 西南庭院角三只叠放红陶花盆 + 绿芽
  px(ctx, 64, 186, 10, 2, 'rgba(64, 54, 38, 0.25)')
  px(ctx, 65, 179, 8, 7, '#61301e')
  px(ctx, 66, 180, 6, 5, '#cb6e4a')
  px(ctx, 65, 178, 8, 2, '#e4926c')
  px(ctx, 67, 174, 4, 4, '#6aa852')
  px(ctx, 68, 173, 2, 2, '#ffe18c')

  // 东南庭院角橡木蓄水小木桶（接海风雨水浇花）
  px(ctx, 250, 186, 14, 3, 'rgba(64, 54, 38, 0.28)')
  px(ctx, 250, 172, 14, 15, '#4c2a18')
  px(ctx, 251, 173, 12, 13, '#9a633b')
  px(ctx, 252, 173, 3, 13, '#c68d56')
  px(ctx, 251, 173, 12, 3, '#72b6d4') // 清澈蓄水
  px(ctx, 253, 174, 5, 1, '#c8ecf8')
  px(ctx, 250, 177, 14, 2, '#5e564e') // 铁箍
  px(ctx, 250, 183, 14, 2, '#5e564e')
}

export function paintGardenProps(ctx: CanvasRenderingContext2D): void {
  drawPergola(ctx)
  for (const bed of GARDEN_BEDS) drawOakBed(ctx, bed.x, bed.y)
  drawWorkbench(ctx)
  drawBouquetCorner(ctx)
  drawCornerAccents(ctx)
}
