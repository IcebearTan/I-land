import {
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

/** 圆润像素叶团（用于花棚攀援玫瑰与紫藤，告别方条绿块）。 */
function drawFoliagePuff(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  px(ctx, cx - rx + 1, cy - ry + 2, rx * 2 - 2, ry * 2 - 1, '#326036')
  px(ctx, cx - rx, cy - ry + 3, rx * 2, Math.max(2, ry * 2 - 3), '#326036')
  px(ctx, cx - rx + 1, cy - ry + 1, rx * 2 - 2, Math.max(2, ry * 2 - 2), '#4e8c46')
  px(ctx, cx - rx + 2, cy - ry, rx * 2 - 4, Math.max(2, ry + 1), '#76b65a')
  px(ctx, cx - Math.floor(rx * 0.5), cy - ry, Math.max(2, rx - 1), 1, '#a6da76')
}

/** 左侧精致园艺工作台（双层桌板 + 翻开图鉴本 + 小花铲 + 铜洒水壶 + 种子麻袋 + 黄铜提灯 + 陶土花瓶）。 */
function drawWorkbench(ctx: CanvasRenderingContext2D): void {
  const x = 20
  const y = 112
  // 桌腿与下层置物搁板（带木纹与内阴影）
  px(ctx, x + 3, y + 12, 5, 19, '#55301a')
  px(ctx, x + 4, y + 13, 2, 17, '#8d5934')
  px(ctx, x + 4, y + 13, 1, 16, '#b57c4b')
  px(ctx, x + 44, y + 12, 5, 19, '#55301a')
  px(ctx, x + 45, y + 13, 2, 17, '#8d5934')
  px(ctx, x + 45, y + 13, 1, 16, '#b57c4b')
  px(ctx, x + 6, y + 22, 40, 4, '#6d4023')
  px(ctx, x + 6, y + 22, 40, 1, '#b87f4d')
  px(ctx, x + 6, y + 25, 40, 1, '#4c2a16')

  // 橡木厚桌面（高光斜角 + 拼板缝 + 细木节）
  px(ctx, x, y, 52, 13, '#472715')
  px(ctx, x + 1, y + 1, 50, 11, '#b27848')
  px(ctx, x + 1, y + 1, 50, 2, '#e6b779')
  px(ctx, x + 1, y + 1, 50, 1, '#f4d39d')
  px(ctx, x + 1, y + 10, 50, 2, '#734424')
  px(ctx, x + 17, y + 3, 1, 7, '#8f5a34')
  px(ctx, x + 35, y + 3, 1, 7, '#8f5a34')

  // 桌面中左：翻开的《海风花谱》图鉴小册 + 金属园艺小花铲
  px(ctx, x + 19, y + 3, 13, 7, '#58341e')
  px(ctx, x + 20, y + 4, 5, 5, '#fdf4dc')
  px(ctx, x + 26, y + 4, 5, 5, '#f4e5c4')
  px(ctx, x + 21, y + 5, 3, 1, '#c59769')
  px(ctx, x + 21, y + 7, 2, 1, '#77b65e')
  px(ctx, x + 27, y + 5, 2, 2, '#eb8a9e')
  px(ctx, x + 29, y + 7, 1, 1, '#77b65e')
  // 迷你银色小花铲
  px(ctx, x + 33, y + 7, 4, 1, '#8c562c')
  px(ctx, x + 37, y + 6, 3, 2, '#c8d0d6')
  px(ctx, x + 38, y + 6, 1, 1, '#f2f7fa')

  // 下层左：光泽铜洒水壶（含喷头花洒与高光）
  px(ctx, x + 10, y + 16, 11, 8, '#52301a')
  px(ctx, x + 11, y + 17, 9, 6, '#cb8b4d')
  px(ctx, x + 11, y + 17, 9, 2, '#f2be7a')
  px(ctx, x + 12, y + 17, 3, 1, '#fff3cc')
  px(ctx, x + 20, y + 18, 4, 2, '#dba05d')
  px(ctx, x + 23, y + 16, 2, 3, '#f2be7a')
  px(ctx, x + 24, y + 16, 1, 1, '#fff3cc')
  px(ctx, x + 8, y + 18, 3, 4, '#9e6433')

  // 下层右：麻绳束口种子袋 + 红陶嫩芽苗盆
  px(ctx, x + 27, y + 15, 11, 9, '#6a4b32')
  px(ctx, x + 28, y + 16, 9, 7, '#e2c89b')
  px(ctx, x + 28, y + 16, 3, 6, '#efe0be')
  px(ctx, x + 30, y + 14, 5, 2, '#c9aa78')
  px(ctx, x + 29, y + 17, 7, 1, '#a95f41')
  px(ctx, x + 31, y + 19, 3, 2, '#73a858')
  px(ctx, x + 40, y + 18, 4, 5, '#c46848')
  px(ctx, x + 40, y + 18, 4, 1, '#e69470')
  px(ctx, x + 41, y + 16, 2, 2, '#78b85a')
  px(ctx, x + 41, y + 15, 1, 1, '#a8dc78')

  // 桌面黄铜玻璃提灯（对齐 GARDEN_PROPS.benchLantern）
  const lx = GARDEN_PROPS.benchLantern.x
  const ly = GARDEN_PROPS.benchLantern.y
  px(ctx, lx - 2, ly - 7, 5, 2, '#8c562c')
  px(ctx, lx - 4, ly - 5, 9, 12, '#3d2415')
  px(ctx, lx - 3, ly - 4, 7, 2, '#d69c52')
  px(ctx, lx - 2, ly - 2, 5, 6, '#ffe08e')
  px(ctx, lx - 1, ly - 1, 3, 4, '#fff9e2')
  px(ctx, lx - 3, ly + 4, 7, 2, '#8c562c')

  // 桌面釉面红陶展示花瓶（对齐 GARDEN_PROPS.vase）
  const vx = GARDEN_PROPS.vase.x
  const vy = GARDEN_PROPS.vase.y
  px(ctx, vx - 4, vy - 1, 9, 9, '#5c2d1c')
  px(ctx, vx - 3, vy, 7, 7, '#cf714d')
  px(ctx, vx - 3, vy, 2, 6, '#eb9b74')
  px(ctx, vx - 2, vy + 1, 1, 3, '#ffd2b4')
  px(ctx, vx - 2, vy - 3, 5, 3, '#ba5e3e')
  px(ctx, vx - 3, vy - 4, 7, 2, '#eb9b74')
}

/** 右侧邮花篮与花束包装台（双层台面 + 包装纸卷 + 格纹衬布交织藤编花篮 + 蜂蜡烛杯）。 */
function drawBouquetCorner(ctx: CanvasRenderingContext2D): void {
  const x = 256
  const y = 118
  px(ctx, x + 3, y + 10, 4, 17, '#55301a')
  px(ctx, x + 4, y + 11, 2, 15, '#8d5934')
  px(ctx, x + 37, y + 10, 4, 17, '#55301a')
  px(ctx, x + 38, y + 11, 2, 15, '#8d5934')
  // 下层包装纸卷与双色丝带轴
  px(ctx, x + 6, y + 20, 32, 3, '#6d4023')
  px(ctx, x + 6, y + 20, 32, 1, '#b57c4b')
  px(ctx, x + 9, y + 17, 12, 3, '#f7ecd4')
  px(ctx, x + 10, y + 18, 10, 1, '#e898a8')
  px(ctx, x + 25, y + 16, 5, 4, '#f0a6b8')
  px(ctx, x + 26, y + 16, 2, 1, '#ffd6e0')
  px(ctx, x + 31, y + 17, 4, 3, '#9ecdf0')
  px(ctx, x + 32, y + 17, 2, 1, '#d8efff')

  // 桌面
  px(ctx, x, y, 44, 11, '#472715')
  px(ctx, x + 1, y + 1, 42, 9, '#b27848')
  px(ctx, x + 1, y + 1, 42, 2, '#e6b779')
  px(ctx, x + 1, y + 1, 42, 1, '#f4d39d')
  px(ctx, x + 1, y + 8, 42, 2, '#734424')

  // 交织纹理藤编带衬布邮花篮（对齐 GARDEN_PROPS.bouquetBasket）
  const bx = GARDEN_PROPS.bouquetBasket.x
  const by = GARDEN_PROPS.bouquetBasket.y
  px(ctx, bx - 9, by - 5, 18, 10, '#59351d')
  px(ctx, bx - 8, by - 4, 16, 8, '#d4a062')
  // 奶油粉格纹衬布翻边
  px(ctx, bx - 8, by - 4, 16, 2, '#fbf1dc')
  px(ctx, bx - 6, by - 4, 3, 2, '#eea2b0')
  px(ctx, bx + 2, by - 4, 3, 2, '#eea2b0')
  // 藤条斜织暗纹 + 亮节
  for (let row = 0; row < 2; row++) {
    for (let i = -7; i <= 6; i += 4) {
      const off = (row % 2) * 2
      px(ctx, bx + i + off, by - 1 + row * 2, 2, 2, '#9e6b3a')
      px(ctx, bx + i + off + 2, by - 1 + row * 2, 2, 1, '#e8bc80')
    }
  }
  // 藤编拱形提手
  px(ctx, bx - 6, by - 11, 12, 2, '#7a4b28')
  px(ctx, bx - 5, by - 11, 10, 1, '#c48d54')
  px(ctx, bx - 7, by - 9, 2, 5, '#7a4b28')
  px(ctx, bx + 5, by - 9, 2, 5, '#7a4b28')

  // 陶瓷碟蜂蜡烛杯（对齐 GARDEN_PROPS.basketCandle）
  const cx = GARDEN_PROPS.basketCandle.x
  const cy = GARDEN_PROPS.basketCandle.y
  px(ctx, cx - 3, cy + 4, 7, 2, '#cfc3ae')
  px(ctx, cx - 2, cy + 4, 5, 1, '#f4ecdc')
  px(ctx, cx - 2, cy - 1, 5, 6, '#5c4132')
  px(ctx, cx - 1, cy, 3, 4, '#fff2c8')
  px(ctx, cx, cy - 2, 1, 2, '#ffd068')
  px(ctx, cx, cy - 2, 1, 1, '#fffaf0')
}

/** 临海白橡木栅栏 + 玫瑰紫藤原木花棚拱门 + 5 颗暖色串灯。 */
function drawPergola(ctx: CanvasRenderingContext2D): void {
  // 无缝延展的白橡木栅栏（左右覆盖至出血边缘，含顶斜切与木纹）
  for (let fx = -GARDEN_BLEED_X + 6; fx < GARDEN_W + GARDEN_BLEED_X - 6; fx += 14) {
    px(ctx, fx, 51, 5, 17, '#5c371e')
    px(ctx, fx + 1, 50, 3, 16, '#edd5a8')
    px(ctx, fx + 1, 50, 1, 15, '#fff7e4')
    px(ctx, fx + 3, 52, 1, 13, '#cfa974')
  }
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 3, '#a4754a')
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 1, '#ecd09c')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 2, '#805332')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 1, '#b68556')

  // 中央原木花棚立柱 + 雕石基座 + 斜向木撑
  for (const lx of [84, 228]) {
    px(ctx, lx - 1, 68, 10, 5, '#6e6858')
    px(ctx, lx, 68, 8, 3, '#cfc7ac')
    px(ctx, lx + 1, 68, 6, 1, '#f2ecda')
    px(ctx, lx, 29, 8, 41, '#4f2c17')
    px(ctx, lx + 1, 29, 6, 40, '#a36b3e')
    px(ctx, lx + 1, 29, 2, 39, '#d8a268')
    px(ctx, lx + 1, 29, 1, 38, '#ecc086')
  }
  px(ctx, 92, 34, 4, 3, '#7d4c2a')
  px(ctx, 92, 37, 2, 3, '#7d4c2a')
  px(ctx, 224, 34, 4, 3, '#7d4c2a')
  px(ctx, 226, 37, 2, 3, '#7d4c2a')

  // 顶部雕花横梁与椽木
  px(ctx, 74, 23, 172, 10, '#472715')
  px(ctx, 75, 24, 170, 8, '#b07444')
  px(ctx, 75, 24, 170, 2, '#e6b274')
  px(ctx, 75, 24, 170, 1, '#f4cf96')
  px(ctx, 75, 30, 170, 2, '#784928')
  for (let gx = 92; gx <= 224; gx += 16) {
    px(ctx, gx, 33, 3, 7, '#6b3e20')
    px(ctx, gx, 33, 1, 6, '#ab7242')
  }

  // 自然连绵攀援的玫瑰与紫藤绿冠（高低错落、顺柱爬升并轻覆横梁，告别等距分段绿块）
  for (const [vx, vy, rx, ry] of [
    [84, 36, 6, 5], [88, 26, 12, 6], [102, 23, 11, 5], [118, 25, 10, 4],
    [136, 23, 11, 5], [154, 22, 13, 5], [173, 24, 11, 4], [191, 23, 11, 5],
    [209, 24, 12, 5], [228, 26, 11, 6], [233, 37, 6, 5],
    [95, 31, 6, 3], [148, 28, 6, 3], [220, 31, 6, 3], [86, 46, 4, 3], [232, 47, 4, 3],
  ] as const) {
    drawFoliagePuff(ctx, vx, vy, rx, ry)
  }
  // 垂坠紫藤花穗与纤细青藤
  for (const [dx, dy, len, wisteria] of [
    [96, 33, 9, true], [142, 32, 8, true], [178, 32, 9, false], [222, 33, 8, true],
  ] as const) {
    px(ctx, dx, dy, 2, len, '#467e41')
    px(ctx, dx, dy + 1, 1, Math.max(2, len - 3), '#7ebc60')
    if (wisteria) {
      px(ctx, dx - 1, dy + len - 4, 3, 3, '#b8a2e6')
      px(ctx, dx, dy + len - 3, 1, 3, '#e4d8ff')
    }
  }
  // 爬藤粉玫瑰与奶油花簇
  for (const [fx, fy, col] of [
    [91, 24, '#f496aa'], [114, 26, '#ffe294'], [134, 23, '#d3bef7'],
    [152, 24, '#f496aa'], [175, 25, '#fff6dc'], [196, 23, '#d3bef7'],
    [210, 24, '#f496aa'], [227, 30, '#ffe294'], [85, 40, '#f496aa'], [231, 42, '#fff6dc'],
  ] as const) {
    px(ctx, fx, fy, 3, 3, col)
    px(ctx, fx + 1, fy, 1, 1, '#fffaf0')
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

/** 角落生活感小景：西南叠放红陶花盆组 & 东南橡木蓄水木桶与木水勺。 */
function drawCornerAccents(ctx: CanvasRenderingContext2D): void {
  // 西南庭院角红陶花盆组（大盆带芽 + 旁倚小空盆）
  px(ctx, 64, 179, 8, 7, '#5e2e1d')
  px(ctx, 65, 180, 6, 5, '#ce704b')
  px(ctx, 65, 180, 2, 4, '#ea9872')
  px(ctx, 64, 178, 8, 2, '#ea9872')
  px(ctx, 66, 174, 4, 4, '#6aa852')
  px(ctx, 67, 173, 2, 2, '#ffe18c')
  // 旁倚小陶盆
  px(ctx, 72, 183, 5, 4, '#5e2e1d')
  px(ctx, 73, 184, 3, 2, '#c76846')
  px(ctx, 72, 183, 5, 1, '#e89570')

  // 东南庭院角橡木蓄水小木桶（接海风雨水浇花 + 桶缘木水勺）
  px(ctx, 250, 172, 14, 15, '#492816')
  px(ctx, 251, 173, 12, 13, '#9c653c')
  px(ctx, 252, 173, 3, 13, '#ca915a')
  px(ctx, 256, 176, 1, 10, '#7c4c2a')
  px(ctx, 260, 176, 1, 10, '#7c4c2a')
  px(ctx, 251, 173, 12, 3, '#6eb6d6')
  px(ctx, 253, 174, 5, 1, '#cef0fa')
  px(ctx, 250, 177, 14, 2, '#5c554c')
  px(ctx, 251, 177, 4, 1, '#8c8378')
  px(ctx, 250, 183, 14, 2, '#5c554c')
  px(ctx, 251, 183, 4, 1, '#8c8378')
  // 搭在桶口的小木水勺柄
  px(ctx, 261, 170, 4, 2, '#cfa064')
  px(ctx, 262, 170, 2, 1, '#f0ce92')
}

export function paintGardenProps(ctx: CanvasRenderingContext2D): void {
  drawPergola(ctx)
  drawWorkbench(ctx)
  drawBouquetCorner(ctx)
  drawCornerAccents(ctx)
}
