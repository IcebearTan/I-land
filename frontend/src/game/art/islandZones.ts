import type Phaser from 'phaser'
import { hash2 } from '../art'
import { DOCK, HOME, ISLAND_GARDEN_PLOTS, PixelArt, TOWER } from './island'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

function drawMicroBlossom(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  px(ctx, x, y + 1, 1, 2, '#3d6d40')
  px(ctx, x - 1, y - 1, 3, 2, color)
  px(ctx, x, y - 1, 1, 1, '#fff7dc')
}

function drawHorizontalFence(ctx: CanvasRenderingContext2D, x: number, y: number, count: number, step = 12): void {
  const span = count * step
  // 栅栏克制落影
  px(ctx, x + 1, y + 11, span + 2, 2, 'rgba(46, 82, 46, 0.22)')
  // 双层横木档
  px(ctx, x, y + 3, span, 3, '#7a4b2b')
  px(ctx, x, y + 3, span, 1, '#d8aa72')
  px(ctx, x, y + 8, span, 2, '#6c4124')
  px(ctx, x, y + 8, span, 1, '#b68454')
  for (let i = 0; i <= count; i++) {
    const px0 = x + i * step
    px(ctx, px0, y, 4, 12, '#4e2d19')
    px(ctx, px0 + 1, y + 1, 2, 10, '#cf9d66')
    px(ctx, px0 + 1, y, 2, 2, '#f5e0b4')
    px(ctx, px0 + 1, y + 1, 1, 9, '#ebd09c')
  }
}

function drawVerticalFence(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number): void {
  px(ctx, x + 3, y0 + 2, 2, y1 - y0, 'rgba(46, 82, 46, 0.20)')
  px(ctx, x, y0, 3, y1 - y0, '#5a351d')
  px(ctx, x + 1, y0, 1, y1 - y0, '#c89660')
  for (let py = y0; py <= y1; py += 11) {
    px(ctx, x - 1, py, 4, 4, '#4e2d19')
    px(ctx, x, py, 2, 3, '#ecd09c')
    px(ctx, x, py, 1, 1, '#fff2d2')
  }
}

function drawSteppingStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  px(ctx, x, y + 1, w, h, '#87806c')
  px(ctx, x, y, w - 1, h - 1, '#cbc3a8')
  px(ctx, x + 1, y, Math.max(1, w - 3), 1, '#ebe4cc')
}

/** 1. 西侧精致海风花圃（与进园后的《海风花圃》100% 风格与布局呼应）。 */
function paintGardenZone(ctx: CanvasRenderingContext2D): void {
  // 花圃清新草坪基座 + 明亮干净的奶油园艺碎石庭院
  px(ctx, 128, 245, 76, 65, '#68a354')
  px(ctx, 131, 248, 70, 59, '#7cb85e')
  // 中心暖奶油细砂石庭院（带细微质感颗粒，温润不发脏）
  px(ctx, 134, 253, 66, 51, '#d4cba9')
  px(ctx, 135, 254, 64, 49, '#e3dbb9')
  // 四角草皮软化收边
  for (const [cx, cy] of [[134, 253], [196, 253], [134, 300], [196, 300]] as const) {
    px(ctx, cx, cy, 4, 4, '#7cb85e')
  }
  for (const [mx, my] of [
    [139, 256], [158, 255], [178, 256], [192, 260],
    [140, 277], [159, 276], [179, 277], [193, 278],
    [142, 299], [164, 300], [186, 299],
  ] as const) {
    px(ctx, mx, my, 3, 1, '#f2ead0')
    px(ctx, mx + 5, my + 1, 2, 1, '#ccc2a0')
  }

  // 入口石板步径（向东连接主岛夯土路，并穿过两排木花床中间）
  for (const [sx, sy, sw, sh] of [
    [203, 277, 8, 5], [213, 278, 7, 4], [195, 276, 7, 5],
    [183, 276, 8, 4], [165, 276, 9, 4], [146, 276, 9, 4],
  ] as const) {
    drawSteppingStone(ctx, sx, sy, sw, sh)
  }

  // 四周雕花橡木栅栏：北/西/南围合，东侧留拱口衔接主径
  drawHorizontalFence(ctx, 129, 240, 6, 12)
  drawVerticalFence(ctx, 129, 248, 304)
  drawVerticalFence(ctx, 201, 248, 267)
  drawVerticalFence(ctx, 201, 290, 304)
  drawHorizontalFence(ctx, 129, 303, 6, 12)

  // 东侧入园小木门柱高光修饰
  for (const py of [268, 287]) {
    px(ctx, 200, py, 5, 5, '#4e2d19')
    px(ctx, 201, py, 3, 4, '#d9a86c')
    px(ctx, 201, py, 2, 1, '#fff3d4')
  }

  // 2×3 浅蜜橡木高架花床 + 真实松软有机壤土（与进园后的《海风花圃》材质完全呼应，告别深棕木箱感）
  for (let slot = 0; slot < ISLAND_GARDEN_PLOTS.length; slot++) {
    const [bx, by] = ISLAND_GARDEN_PLOTS[slot]
    const x = bx - 9
    const y = by - 7
    px(ctx, x + 1, y + 14, 17, 2, 'rgba(72, 62, 44, 0.22)')
    // 浅暖蜜色橡木低矮边框（与深色土壤清晰分层）
    px(ctx, x, y, 18, 14, '#56331b')
    px(ctx, x + 1, y + 1, 16, 12, '#d8a866')
    px(ctx, x + 1, y + 1, 16, 1, '#fae5b4')
    px(ctx, x + 1, y + 1, 1, 11, '#ecd096')
    px(ctx, x + 1, y + 11, 16, 2, '#a8723c')
    px(ctx, x + 1, y + 12, 16, 1, '#84542a')
    // 温和木榫角点
    for (const [nx, ny] of [[x + 1, y + 1], [x + 16, y + 1], [x + 1, y + 11], [x + 16, y + 11]] as const) {
      px(ctx, nx, ny, 1, 1, '#fff0ca')
    }
    // 内部逐像素肥沃有机翻土（深褐腐殖土 + 碎土团粒 + 微沙矿粒 + 边角小苔叶）
    for (let ly = 0; ly < 9; ly++) {
      for (let lx = 0; lx < 14; lx++) {
        if (ly === 0) {
          px(ctx, x + 2 + lx, y + 2 + ly, 1, 1, '#3b2215')
          continue
        }
        const nx = (lx - 6.5) / 6.5
        const ny = (ly - 4.5) / 4.5
        const mound = Math.max(0, 1 - Math.hypot(nx * 1.05, ny * 1.25)) * 0.42
        const ridge = Math.sin((ly + hash2(lx + slot * 7, ly) * 1.4) * 1.25) * 0.22 + 0.22
        const clod = hash2(lx * 3 + slot * 19, ly * 3 + slot * 31) * 0.42
        const val = mound + ridge + clod
        let col = '#533220'
        if (val < 0.36) col = '#3f2518'
        else if (val < 0.56) col = '#553421'
        else if (val < 0.78) col = '#6f462d'
        else col = '#8c5d3d'
        if (hash2(lx * 5 + slot * 13, ly * 5 + slot * 23) > 0.94 && lx > 1 && lx < 12 && ly > 1 && ly < 7) {
          col = '#bfa07a'
        }
        px(ctx, x + 2 + lx, y + 2 + ly, 1, 1, col)
      }
    }
    // 边角微小苔芽，增加自然园艺呼吸感
    px(ctx, x + (slot % 2 === 0 ? 3 : 14), y + 10, 1, 1, '#79b85c')
  }

  // 西北角迷你园艺台（铜洒水壶 + 种子小袋 + 红陶小花瓶）
  px(ctx, 134, 250, 12, 6, '#522e19')
  px(ctx, 135, 251, 10, 4, '#b07645')
  px(ctx, 135, 251, 10, 1, '#dfb074')
  px(ctx, 136, 249, 3, 3, '#d99852') // 迷你铜洒水壶
  px(ctx, 141, 249, 3, 3, '#c96c4c') // 红陶花瓶
  px(ctx, 142, 248, 1, 1, '#84bf60')

  // 东北角迷你编织花束篮
  px(ctx, 191, 251, 7, 5, '#59341d')
  px(ctx, 192, 252, 5, 3, '#d19f62')
  px(ctx, 193, 251, 3, 1, '#f29cb0')

  // 栅栏外沿探头野花与嫩草簇，自然融入草坪
  for (const [fx, fy, col] of [
    [125, 256, '#f29cb0'], [126, 294, '#ffe18c'], [142, 316, '#fff6dc'],
    [186, 316, '#f29cb0'], [207, 260, '#a8d6f5'], [207, 298, '#ffe18c'],
  ] as const) {
    drawMicroBlossom(ctx, fx, fy, col)
  }
}

/** 2. 小屋前天然拼花石板庭院 + 两侧矮花境 + 门前草席垫。 */
function paintCottageCourtyard(ctx: CanvasRenderingContext2D): void {
  // 庭院底层软泥缝隙
  px(ctx, 217, 229, 98, 29, '#8b8570')
  const tones = ['#cec7ad', '#dfd8be', '#bfb89e', '#d6cfb5'] as const
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const stagger = (row % 2) * 5
      const sx = 218 + col * 12 + stagger
      const sy = 230 + row * 7
      if (sx + 10 > 315) continue
      // 避让最外四角让庭院轮廓略带圆润有机感
      if (row === 3 && (col === 0 || col === 7)) continue
      const w = 10 + ((row + col) % 2)
      const h = 5
      const tone = tones[(row * 3 + col) % tones.length]
      px(ctx, sx, sy + 1, w, h, '#7f7865')
      px(ctx, sx, sy, w - 1, h - 1, tone)
      px(ctx, sx + 1, sy, w - 3, 1, '#f0e9d2')
      if ((row + col) % 4 === 0) px(ctx, sx + w - 2, sy + h - 1, 2, 1, '#6aa152')
    }
  }
  // 小屋入口编织小门垫（对齐 HOME.x = 266, y = 232）
  px(ctx, HOME.x - 12, HOME.y + 2, 24, 7, '#6b4226')
  px(ctx, HOME.x - 11, HOME.y + 3, 22, 5, '#c8965d')
  px(ctx, HOME.x - 9, HOME.y + 4, 18, 3, '#e3ba82')
  px(ctx, HOME.x - 7, HOME.y + 5, 14, 1, '#b8764c')
  // 庭院西南/东南边缘小花坛点缀
  for (const [fx, fy, col] of [
    [215, 236, '#f29cb0'], [214, 249, '#fff5d8'], [316, 250, '#ffe18c'],
  ] as const) {
    drawMicroBlossom(ctx, fx, fy, col)
  }
}

/** 3. 东侧海风双人野餐角（流苏格纹布 + 藤编篮 + 热茶点心 + 小雏菊）。 */
function paintPicnicCorner(ctx: CanvasRenderingContext2D): void {
  // 草地克制压影
  px(ctx, 355, 298, 48, 30, 'rgba(46, 82, 46, 0.20)')
  // 白色流苏穗边
  for (let fx = 353; fx <= 398; fx += 3) {
    px(ctx, fx, 294, 1, 2, '#f5ebd6')
    px(ctx, fx, 324, 1, 2, '#f5ebd6')
  }
  for (let fy = 296; fy <= 322; fy += 3) {
    px(ctx, 351, fy, 2, 1, '#f5ebd6')
    px(ctx, 400, fy, 2, 1, '#f5ebd6')
  }
  // 暖奶油底野餐布 + 柔粉/杏色编织格纹
  px(ctx, 353, 295, 47, 29, '#fff3de')
  px(ctx, 353, 295, 47, 1, '#e6c5a3')
  px(ctx, 353, 323, 47, 1, '#d9b290')
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 7; gx++) {
      const rx = 355 + gx * 6
      const ry = 297 + gy * 6
      if ((gx + gy) % 2 === 0) {
        px(ctx, rx, ry, 6, 6, '#e39d8f')
        px(ctx, rx, ry, 6, 1, '#edb1a4')
      } else {
        px(ctx, rx + 2, ry + 2, 2, 2, '#f7dfcc')
      }
    }
  }
  // 藤编带盖野餐篮（左上）
  px(ctx, 360, 308, 14, 2, 'rgba(110, 68, 44, 0.32)')
  px(ctx, 360, 300, 14, 9, '#5e3920')
  px(ctx, 361, 301, 12, 7, '#c79258')
  px(ctx, 361, 301, 12, 2, '#e6bc80')
  px(ctx, 363, 298, 8, 2, '#7d4d2c')
  px(ctx, 363, 303, 1, 4, '#9a683a')
  px(ctx, 367, 303, 1, 4, '#9a683a')
  px(ctx, 371, 303, 1, 4, '#9a683a')
  // 中央点心小瓷盘（两颗草莓甜点）
  px(ctx, 379, 303, 9, 6, '#d9cdb8')
  px(ctx, 380, 304, 7, 4, '#fffaf0')
  px(ctx, 381, 305, 2, 2, '#e8687c')
  px(ctx, 384, 305, 2, 2, '#f0b86e')
  // 两只温热茶杯（右下）
  for (const cx of [381, 391]) {
    px(ctx, cx, 313, 5, 5, '#c7b8a0')
    px(ctx, cx, 312, 5, 4, '#fffaf0')
    px(ctx, cx + 1, 313, 3, 2, '#9e623c')
    px(ctx, cx + 5, 313, 1, 2, '#e8dcc8')
  }
  // 野餐角外侧小雏菊
  drawMicroBlossom(ctx, 349, 319, '#fff7df')
  drawMicroBlossom(ctx, 403, 302, '#ffe18c')
}

/** 4. 海风原木码头与灯塔石阶衔接升级。 */
function paintDockAndHeadland(ctx: CanvasRenderingContext2D): void {
  // 码头入水投影与水下阴影
  px(ctx, DOCK.left + 4, DOCK.top + 5, 37, DOCK.bottom - DOCK.top + 2, 'rgba(34, 66, 94, 0.42)')
  // 岸边木枕过渡石板
  for (const [sx, sy, sw, sh] of [
    [DOCK.left + 3, DOCK.top - 6, 12, 5],
    [DOCK.left + 19, DOCK.top - 5, 13, 5],
  ] as const) {
    drawSteppingStone(ctx, sx, sy, sw, sh)
  }
  // 逐块纹理木板（深浅交替、木纹、防滑缝隙与铁钉）
  const plankColors = ['#bc9362', '#c59c6a', '#b38959', '#c19766'] as const
  for (let y = DOCK.top, idx = 0; y < DOCK.bottom; y += 5, idx++) {
    px(ctx, DOCK.left, y, 36, 5, '#59361e')
    px(ctx, DOCK.left + 1, y, 34, 4, plankColors[idx % plankColors.length])
    px(ctx, DOCK.left + 1, y, 34, 1, '#e6c38c')
    px(ctx, DOCK.left + 6 + (idx * 5) % 14, y + 2, 10, 1, '#9f754a')
    // 两侧沉头铁钉
    px(ctx, DOCK.left + 3, y + 2, 1, 1, '#4b2d1a')
    px(ctx, DOCK.right - 4, y + 2, 1, 1, '#4b2d1a')
  }
  // 码头两侧立柱 + 缠绕系船麻绳
  for (const x of [DOCK.left - 2, DOCK.right - 2]) {
    for (const y of [DOCK.top + 3, DOCK.top + 37, DOCK.bottom - 9]) {
      px(ctx, x, y, 5, 12, '#4a2b18')
      px(ctx, x + 1, y + 1, 3, 10, '#a36e42')
      px(ctx, x + 1, y + 1, 1, 9, '#d6a46c')
      px(ctx, x, y - 1, 5, 3, '#ebd09c')
      // 麻绳绕柱细节
      px(ctx, x, y + 4, 5, 1, '#d6ba88')
      px(ctx, x, y + 6, 5, 1, '#bda06e')
    }
  }
  // 灯塔南坡小鹅卵石过渡，让灯塔底座与路径更融合
  for (const [sx, sy, sw, sh] of [
    [TOWER.x - 6, TOWER.y + 8, 9, 4],
    [TOWER.x + 5, TOWER.y + 11, 7, 4],
    [TOWER.x - 10, TOWER.y + 15, 8, 4],
  ] as const) {
    drawSteppingStone(ctx, sx, sy, sw, sh)
  }
  // 东侧观海长椅下的暖石垫脚与背后的野花点缀（长椅位于 398, 241）
  for (const [sx, sy, sw, sh] of [
    [382, 242, 11, 4], [396, 243, 12, 4], [410, 242, 9, 4],
  ] as const) {
    drawSteppingStone(ctx, sx, sy, sw, sh)
  }
  drawMicroBlossom(ctx, 376, 237, '#fff6dc')
  drawMicroBlossom(ctx, 417, 232, '#f29cb0')

  // 中西南草坪自然留白区的疏密平衡：一组柔和花甸小景与鹅卵石
  drawSteppingStone(ctx, 258, 318, 6, 3)
  drawSteppingStone(ctx, 266, 322, 5, 3)
  for (const [fx, fy, col] of [
    [252, 314, '#fff6dc'], [257, 325, '#ffe18c'], [274, 316, '#f4b0bd'],
    [282, 336, '#b7dcfa'], [246, 334, '#fff6dc'],
  ] as const) {
    drawMicroBlossom(ctx, fx, fy, col)
  }
}

/** 合成四大主岛精致功能区地面细节到当前地形画布。 */
export function paintIslandZones(ctx: CanvasRenderingContext2D): void {
  paintCottageCourtyard(ctx)
  paintGardenZone(ctx)
  paintPicnicCorner(ctx)
  paintDockAndHeadland(ctx)
}

/**
 * 主岛花圃北侧缩微原木玫瑰花棚拱门精灵（46×22），
 * 与进入《海风花圃》后的花棚拱门一一对应。
 */
export function buildIslandGardenArch(scene: Phaser.Scene): void {
  const p = new PixelArt(46, 25)
  // 左右雕花木立柱 + 稳固石木底座（踩在北栅栏底缘草地上）
  for (const lx of [3, 39]) {
    p.rect(lx, 6, 4, 18, '#4a2918')
    p.rect(lx + 1, 6, 2, 17, '#9f693d')
    p.rect(lx + 1, 6, 1, 16, '#d19b60')
    p.rect(lx - 1, 22, 6, 3, '#52311c')
    p.rect(lx, 22, 4, 2, '#c5925d')
  }
  // 顶部横梁与花格椽条
  p.rect(0, 3, 46, 5, '#4a2918')
  p.rect(1, 4, 44, 3, '#a86e40')
  p.rect(1, 4, 44, 1, '#dfa96c')
  for (let gx = 9; gx <= 35; gx += 6) p.rect(gx, 8, 1, 3, '#6e4124')
  // 攀援青藤叶片
  for (const [vx, vy, w] of [[4, 2, 10], [16, 1, 14], [32, 2, 10], [3, 9, 4], [39, 9, 4]] as const) {
    p.rect(vx, vy + 1, w, 3, '#386839')
    p.rect(vx + 1, vy, Math.max(2, w - 2), 3, '#5a944a')
    p.rect(vx + 2, vy, Math.max(1, Math.floor(w / 2)), 1, '#8ec466')
  }
  // 爬藤粉红与奶油玫瑰花苞
  for (const [fx, fy, col] of [
    [7, 2, '#f294a8'], [14, 3, '#ffe194'], [22, 1, '#fff5dc'],
    [29, 3, '#f294a8'], [36, 2, '#ffe194'], [4, 11, '#f294a8'], [40, 12, '#fff5dc'],
  ] as const) {
    p.rect(fx, fy, 2, 2, col)
    p.rect(fx, fy, 1, 1, '#fffaf0')
  }
  // 梁下三颗暖色小串灯（夜晚由 IslandLighting 点亮光晕）
  for (const bx of [13, 23, 33]) {
    p.rect(bx, 8, 1, 1, '#52321e')
    p.rect(bx - 1, 9, 3, 2, '#ffe394')
    p.rect(bx, 9, 1, 1, '#fffaf0')
  }
  p.texture(scene, 'island-garden-arch-v4')
}
