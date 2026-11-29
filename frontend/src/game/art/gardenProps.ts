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

/** 左侧精雕园艺工作台（厚实胡桃蜜木桌面 + 精装翻开《海风花谱》图鉴 + 锤纹铜壶 + 亚麻种子袋 + 提灯花瓶）。 */
function drawWorkbench(ctx: CanvasRenderingContext2D): void {
  const x = 19
  const y = 111
  // 四角雕木桌腿（带立体受光棱边与稳固脚座）
  for (const lx of [x + 3, x + 46]) {
    px(ctx, lx, y + 13, 5, 19, '#4c2916')
    px(ctx, lx + 1, y + 13, 3, 18, '#8d5832')
    px(ctx, lx + 1, y + 13, 1, 17, '#c78f56')
    px(ctx, lx, y + 30, 5, 2, '#5e351c')
  }
  // 桌底暗影围挡与下层条板置物架
  px(ctx, x + 6, y + 13, 42, 3, '#5c341b')
  px(ctx, x + 7, y + 23, 40, 4, '#5a331a')
  px(ctx, x + 7, y + 23, 40, 1, '#c89158')
  px(ctx, x + 7, y + 24, 40, 2, '#915c35')
  for (let sx = x + 15; sx <= x + 39; sx += 8) px(ctx, sx, y + 23, 1, 3, '#6e4122')

  // 厚实蜜橡木精雕桌面（多阶木纹、拼板缝、木榫销钉与倒角高光）
  px(ctx, x, y, 54, 14, '#442413')
  px(ctx, x + 1, y + 1, 52, 12, '#b97e4a')
  px(ctx, x + 1, y + 1, 52, 3, '#e8b97a')
  px(ctx, x + 1, y + 1, 52, 1, '#f9e0aa')
  px(ctx, x + 2, y + 5, 14, 1, '#d2995d')
  px(ctx, x + 37, y + 4, 13, 1, '#d2995d')
  px(ctx, x + 1, y + 10, 52, 3, '#7b4a27')
  px(ctx, x + 1, y + 12, 52, 1, '#5c341a')
  // 桌面纵拼木缝与木销
  px(ctx, x + 16, y + 2, 1, 8, '#955f37')
  px(ctx, x + 36, y + 2, 1, 8, '#955f37')
  px(ctx, x + 4, y + 11, 1, 1, '#d9a468')
  px(ctx, x + 49, y + 11, 1, 1, '#d9a468')

  // 桌面中央：精装翻开的《海风花谱》图鉴大册（酒红皮革包角 + 烫金护角 + 插画羊皮纸页 + 红金丝带书签）
  const bx = x + 17
  const by = y + 2
  px(ctx, bx, by + 1, 17, 9, '#4c201d') // 皮革底封
  px(ctx, bx + 1, by + 1, 15, 8, '#7d3732') // 酒红封面边
  // 四角细微黄铜书角
  px(ctx, bx, by + 1, 1, 1, '#f4cf80')
  px(ctx, bx + 16, by + 1, 1, 1, '#f4cf80')
  px(ctx, bx, by + 9, 1, 1, '#f4cf80')
  px(ctx, bx + 16, by + 9, 1, 1, '#f4cf80')
  // 摊开的立体暖羊皮纸双页
  px(ctx, bx + 2, by, 6, 8, '#fff9e8')
  px(ctx, bx + 9, by, 6, 8, '#f5e7c6')
  px(ctx, bx + 2, by + 7, 6, 1, '#e6d3ab')
  px(ctx, bx + 9, by + 7, 6, 1, '#dcc598')
  px(ctx, bx + 8, by + 1, 1, 7, '#b59268') // 书脊压痕
  // 左页手写花谱笔记行 + 右页压花彩绘小插画
  px(ctx, bx + 3, by + 2, 4, 1, '#9c714e')
  px(ctx, bx + 3, by + 4, 3, 1, '#b58a62')
  px(ctx, bx + 3, by + 6, 4, 1, '#9c714e')
  px(ctx, bx + 11, by + 2, 3, 2, '#ec849a') // 玫瑰插画花冠
  px(ctx, bx + 12, by + 2, 1, 1, '#ffe8ef')
  px(ctx, bx + 12, by + 4, 1, 2, '#5a994a') // 绿叶茎
  px(ctx, bx + 10, by + 5, 2, 1, '#7fc262')
  // 垂出书页底缘的绯红金边丝带书签
  px(ctx, bx + 8, by + 9, 2, 3, '#cf4e5e')
  px(ctx, bx + 8, by + 11, 1, 1, '#f4cf80')

  // 桌面右侧小花铲（木柄 + 亮银弧面铲头）
  px(ctx, x + 35, y + 7, 3, 1, '#7c4824')
  px(ctx, x + 38, y + 6, 3, 2, '#cad4dc')
  px(ctx, x + 39, y + 6, 2, 1, '#f5faff')

  // 下层左：锤纹赤铜洒水壶（高光弧面 + 顶部弧柄 + 带孔花洒嘴）
  px(ctx, x + 10, y + 15, 11, 9, '#4c2b17')
  px(ctx, x + 11, y + 16, 9, 7, '#c77f42')
  px(ctx, x + 11, y + 16, 9, 2, '#f0b86e')
  px(ctx, x + 12, y + 16, 4, 1, '#fff3cd')
  px(ctx, x + 12, y + 20, 7, 2, '#9e5d2c')
  px(ctx, x + 12, y + 14, 6, 2, '#8c4e24') // 提梁
  px(ctx, x + 13, y + 14, 4, 1, '#d99a55')
  px(ctx, x + 20, y + 18, 4, 2, '#d99852') // 壶嘴
  px(ctx, x + 23, y + 16, 2, 3, '#f2be7a') // 花洒喷头
  px(ctx, x + 24, y + 16, 1, 1, '#fff5d4')
  px(ctx, x + 8, y + 17, 3, 5, '#96592b')

  // 下层右：编织亚麻种子麻袋（细织纹 + 红绳束口 + 嫩叶印记）+ 釉面陶土嫩芽小盆
  px(ctx, x + 28, y + 15, 11, 9, '#62442c')
  px(ctx, x + 29, y + 16, 9, 7, '#e2c99d')
  px(ctx, x + 29, y + 16, 3, 6, '#f4e6c6')
  px(ctx, x + 31, y + 14, 5, 2, '#cbb080')
  px(ctx, x + 30, y + 17, 7, 1, '#b8544c') // 红麻绳
  px(ctx, x + 32, y + 19, 3, 2, '#6ca652') // 种子袋草叶印章
  px(ctx, x + 33, y + 19, 1, 1, '#a6da76')
  px(ctx, x + 41, y + 18, 4, 5, '#612f1d')
  px(ctx, x + 42, y + 19, 2, 3, '#d4744e')
  px(ctx, x + 41, y + 18, 4, 1, '#ee9e76')
  px(ctx, x + 42, y + 16, 2, 2, '#6cb052')
  px(ctx, x + 42, y + 15, 1, 1, '#aee27c')

  // 桌面左：精工黄铜玻璃提灯（对齐 GARDEN_PROPS.benchLantern）
  const lx = GARDEN_PROPS.benchLantern.x
  const ly = GARDEN_PROPS.benchLantern.y
  px(ctx, lx - 2, ly - 7, 5, 2, '#a36834')
  px(ctx, lx - 1, ly - 8, 3, 1, '#e8bc72')
  px(ctx, lx - 4, ly - 5, 9, 12, '#3d2415')
  px(ctx, lx - 3, ly - 4, 7, 2, '#dfaa5c')
  px(ctx, lx - 2, ly - 4, 3, 1, '#fce2a2')
  px(ctx, lx - 2, ly - 2, 5, 6, '#ffe08e')
  px(ctx, lx - 1, ly - 1, 3, 4, '#fffbe6')
  px(ctx, lx - 3, ly + 4, 7, 2, '#965c2e')

  // 桌面右：圆润釉面红陶花瓶（对齐 GARDEN_PROPS.vase，带奶白陶饰环与窑变高光）
  const vx = GARDEN_PROPS.vase.x
  const vy = GARDEN_PROPS.vase.y
  px(ctx, vx - 4, vy - 1, 9, 9, '#592b1a')
  px(ctx, vx - 3, vy, 7, 7, '#d1714c')
  px(ctx, vx - 3, vy, 3, 6, '#ec9d74')
  px(ctx, vx - 2, vy + 1, 1, 3, '#ffd9be')
  px(ctx, vx - 3, vy + 4, 7, 1, '#f4e0be') // 奶白釉面饰带
  px(ctx, vx - 2, vy - 3, 5, 3, '#ba5e3e')
  px(ctx, vx - 3, vy - 4, 7, 2, '#ef9f76')
  px(ctx, vx - 2, vy - 4, 3, 1, '#ffd4b5')
}

/** 右侧邮花篮与花束包装台（蕾丝亚麻桌布 + 立体人字纹藤编花篮 + 包装纸卷、丝带轴、花艺剪 + 蜂蜡烛杯）。 */
function drawBouquetCorner(ctx: CanvasRenderingContext2D): void {
  const x = 254
  const y = 117
  // 四角桌腿与下层花艺耗材架
  for (const lx of [x + 3, x + 40]) {
    px(ctx, lx, y + 11, 4, 17, '#4c2916')
    px(ctx, lx + 1, y + 11, 2, 16, '#8d5832')
    px(ctx, lx + 1, y + 11, 1, 15, '#c78f56')
  }
  px(ctx, x + 6, y + 21, 35, 3, '#5a331a')
  px(ctx, x + 6, y + 21, 35, 1, '#c89158')
  // 下层：花束牛皮纸与粉雾包装纸卷（带空心卷口）+ 三色丝带轴 + 银色花艺剪
  px(ctx, x + 8, y + 17, 13, 4, '#dfc49a')
  px(ctx, x + 8, y + 17, 13, 1, '#f9efd8')
  px(ctx, x + 9, y + 19, 11, 1, '#f09cae') // 粉纸夹层
  px(ctx, x + 20, y + 18, 1, 2, '#7d5336') // 卷轴空心口
  px(ctx, x + 24, y + 16, 4, 5, '#eb92a8') // 玫粉丝带轴
  px(ctx, x + 25, y + 16, 2, 1, '#ffd6e2')
  px(ctx, x + 29, y + 17, 4, 4, '#8fc4eb') // 晴空蓝丝带轴
  px(ctx, x + 30, y + 17, 2, 1, '#d6efff')
  px(ctx, x + 34, y + 18, 4, 3, '#f2cf78') // 奶油金丝带轴
  px(ctx, x + 35, y + 18, 2, 1, '#fff3c4')

  // 雕花蜜橡木包装桌面
  px(ctx, x, y, 47, 12, '#442413')
  px(ctx, x + 1, y + 1, 45, 10, '#b97e4a')
  px(ctx, x + 1, y + 1, 45, 2, '#e8b97a')
  px(ctx, x + 1, y + 1, 45, 1, '#f9e0aa')
  px(ctx, x + 1, y + 9, 45, 2, '#7b4a27')

  // 垂挂在桌面中央的奶白亚麻蕾丝桌旗（让右桌材质层次瞬间丰富！）
  px(ctx, x + 10, y + 2, 22, 11, '#efe1c2')
  px(ctx, x + 11, y + 2, 20, 9, '#fff9ea')
  px(ctx, x + 11, y + 9, 20, 1, '#e6b2bd') // 柔粉细织边
  for (let lx = x + 11; lx <= x + 29; lx += 3) px(ctx, lx, y + 13, 2, 1, '#fff9ea') // 蕾丝小齿边

  // 立体人字纹藤编邮花篮（对齐 GARDEN_PROPS.bouquetBasket，精雕编织纹 + 草莓格纹翻边衬布 + 鲜花绿叶微露）
  const bx = GARDEN_PROPS.bouquetBasket.x
  const by = GARDEN_PROPS.bouquetBasket.y
  // 拱形双股编织藤提手
  px(ctx, bx - 7, by - 12, 14, 2, '#693d1f')
  px(ctx, bx - 6, by - 12, 12, 1, '#cfa062')
  px(ctx, bx - 4, by - 12, 8, 1, '#f4d398')
  px(ctx, bx - 8, by - 10, 2, 6, '#693d1f')
  px(ctx, bx - 7, by - 10, 1, 5, '#cfa062')
  px(ctx, bx + 6, by - 10, 2, 6, '#693d1f')
  px(ctx, bx + 6, by - 10, 1, 5, '#b67f45')

  // 篮内微露的清新绿叶与嫩花瓣（有生气的鲜花篮）
  px(ctx, bx - 6, by - 7, 4, 2, '#5c9c4c')
  px(ctx, bx + 2, by - 7, 4, 2, '#76b85c')
  px(ctx, bx - 3, by - 8, 3, 2, '#f59eb2')
  px(ctx, bx + 1, by - 8, 3, 2, '#ffe494')

  // 篮身轮廓与渐变暖金藤编体
  px(ctx, bx - 10, by - 5, 20, 11, '#522f18')
  px(ctx, bx - 9, by - 4, 18, 9, '#c99352')
  px(ctx, bx - 9, by + 3, 18, 2, '#9c6835') // 篮底微收暗面
  // 编织篮口粗藤卷边
  px(ctx, bx - 10, by - 5, 20, 2, '#dfa968')
  px(ctx, bx - 9, by - 5, 18, 1, '#f7d99e')
  // 草莓奶油格纹翻边衬布（自然波浪下摆）
  px(ctx, bx - 8, by - 4, 16, 3, '#fff9eb')
  for (let gx = -7; gx <= 5; gx += 4) {
    px(ctx, bx + gx, by - 4, 2, 2, '#ef96aa')
    px(ctx, bx + gx + 2, by - 2, 2, 1, '#d8768c')
  }
  // 人字交叉立体藤条编织纹（深缝 + 暖藤 + 受光藤节）
  for (let row = 0; row < 2; row++) {
    const ry = by + row * 2
    const shift = row * 2
    for (let ix = -8; ix <= 6; ix += 4) {
      px(ctx, bx + ix + shift, ry, 2, 2, '#8a572c')
      px(ctx, bx + ix + shift + 2, ry, 2, 1, '#e8bc7e')
      px(ctx, bx + ix + shift + 2, ry + 1, 2, 1, '#b87f44')
    }
  }

  // 釉面陶瓷小碟 + 暖融蜂蜡柱烛（对齐 GARDEN_PROPS.basketCandle）
  const cx = GARDEN_PROPS.basketCandle.x
  const cy = GARDEN_PROPS.basketCandle.y
  px(ctx, cx - 4, cy + 4, 9, 2, '#b8ab96')
  px(ctx, cx - 3, cy + 4, 7, 1, '#f8f2e4')
  px(ctx, cx - 2, cy - 1, 5, 6, '#624432')
  px(ctx, cx - 1, cy, 3, 4, '#fff3cc')
  px(ctx, cx - 1, cy, 1, 3, '#fffdf5')
  px(ctx, cx, cy - 3, 1, 3, '#ffd26a')
  px(ctx, cx, cy - 3, 1, 1, '#fffcf0')
}

/** 临海白橡木栅栏 + 连绵玫瑰紫藤原木花棚拱门 + 5 颗暖色串灯。 */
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

  // 自然连绵攀援的玫瑰与紫藤绿冠（高低错落、顺柱爬升并轻覆横梁）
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
  px(ctx, 64, 179, 8, 7, '#5e2e1d')
  px(ctx, 65, 180, 6, 5, '#ce704b')
  px(ctx, 65, 180, 2, 4, '#ea9872')
  px(ctx, 64, 178, 8, 2, '#ea9872')
  px(ctx, 66, 174, 4, 4, '#6aa852')
  px(ctx, 67, 173, 2, 2, '#ffe18c')
  px(ctx, 72, 183, 5, 4, '#5e2e1d')
  px(ctx, 73, 184, 3, 2, '#c76846')
  px(ctx, 72, 183, 5, 1, '#e89570')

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
  px(ctx, 261, 170, 4, 2, '#cfa064')
  px(ctx, 262, 170, 2, 1, '#f0ce92')
}

export function paintGardenProps(ctx: CanvasRenderingContext2D): void {
  drawPergola(ctx)
  drawWorkbench(ctx)
  drawBouquetCorner(ctx)
  drawCornerAccents(ctx)
}
