import { hash2 } from '../art'
import { GARDEN_BLEED_TOP, GARDEN_BLEED_X } from './gardenArt'

/** 南向入园小径中心线 X（地形与石板共用，确保步石始终自然贴合小径走向）。 */
export function gardenTrailCenterX(wy: number): number {
  return 162 + Math.sin((wy - 192) * 0.036) * 5.5
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

interface StonePalette {
  hi: string
  light: string
  mid: string
  shade: string
  bevel: string
  vein: string
}

// 三组天然海岛暖灰/砂岩/石灰岩色阶（相邻步石微差交替，打破机械复制感）
const STONE_PALETTES: readonly StonePalette[] = [
  {
    hi: '#f8f2e1',
    light: '#eae1ca',
    mid: '#ddd2b7',
    shade: '#cbc0a4',
    bevel: '#b5a88b',
    vein: '#c2b699',
  },
  {
    hi: '#f5ebd6',
    light: '#e4d6ba',
    mid: '#d6c6a7',
    shade: '#c4b393',
    bevel: '#ad9c7d',
    vein: '#bba989',
  },
  {
    hi: '#f2efe2',
    light: '#e0ddd0',
    mid: '#d1cebe',
    shade: '#bfbba9',
    bevel: '#a8a391',
    vein: '#b4b09e',
  },
]

// 6 种手工修边的不规则自然步石轮廓（每行 [左起, 右止]，零呆板矩形与梯子感）
const STONE_SHAPES: readonly (readonly (readonly [number, number])[])[] = [
  // 0: 宽润海风大石板（14×8）
  [[3, 10], [1, 12], [0, 13], [0, 13], [0, 13], [1, 12], [2, 11], [4, 9]],
  // 1: 微斜梯形青石（12×8）
  [[2, 8], [1, 10], [0, 11], [0, 11], [1, 11], [1, 10], [2, 9], [3, 8]],
  // 2: 圆润河卵扁石（11×7）
  [[3, 8], [1, 9], [0, 10], [0, 10], [0, 10], [1, 9], [3, 8]],
  // 3: 微微缺角乡间石（13×8）
  [[2, 9], [1, 11], [0, 12], [0, 12], [1, 12], [1, 11], [2, 10], [3, 9]],
  // 4: 紧凑圆角中步石（10×7）
  [[2, 7], [1, 8], [0, 9], [0, 9], [0, 9], [1, 8], [2, 7]],
  // 5: 庭院扁平嵌步石（11×5，适合碎石庭院平滑铺装）
  [[2, 8], [1, 9], [0, 10], [1, 9], [2, 8]],
]

function isInsideShape(rows: readonly (readonly [number, number])[], rx: number, ry: number): boolean {
  if (ry < 0 || ry >= rows.length) return false
  const [l, r] = rows[ry]
  return rx >= l && rx <= r
}

/** 绘制一块嵌入地面的手工自然步石（柔和土缝压边 + 受光倒角 + 微砾纹理 + 浅石脉）。 */
function drawOrganicStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shapeIdx: number,
  palIdx: number,
  seed: number,
  surface: 'dirt' | 'gravel',
  flipX = false,
): void {
  const rawRows = STONE_SHAPES[shapeIdx % STONE_SHAPES.length]
  const maxX = Math.max(...rawRows.map(([, r]) => r))
  const rows = flipX ? rawRows.map(([l, r]) => [maxX - r, maxX - l] as const) : rawRows
  const pal = STONE_PALETTES[palIdx % STONE_PALETTES.length]
  const seamRim = surface === 'dirt' ? '#bb9c6e' : '#c3b89a'
  const seamDeep = surface === 'dirt' ? '#a5865a' : '#afa385'
  const ox = Math.floor(x - maxX / 2)
  const oy = Math.floor(y - rows.length / 2)

  // 1. 极克制的贴地土缝压边（让石头真正嵌进地面，而非悬浮阴影块）
  for (let ry = 0; ry < rows.length; ry++) {
    const [l, r] = rows[ry]
    px(ctx, ox + l, oy + ry + 1, r - l + 1, 1, ry >= rows.length - 2 ? seamDeep : seamRim)
    if (!isInsideShape(rows, r + 1, ry)) {
      px(ctx, ox + r + 1, oy + ry, 1, 1, seamRim)
    }
  }

  // 2. 逐像素天然石面：左上受光倒角 + 细微矿物颗粒 + 右下自然厚度折边
  for (let ry = 0; ry < rows.length; ry++) {
    const [l, r] = rows[ry]
    for (let rx = l; rx <= r; rx++) {
      const topExposed = !isInsideShape(rows, rx, ry - 1)
      const bottomExposed = !isInsideShape(rows, rx, ry + 1)
      const leftExposed = !isInsideShape(rows, rx - 1, ry)
      const rightExposed = !isInsideShape(rows, rx + 1, ry)
      const h = hash2(rx * 5 + seed * 17, ry * 5 + seed * 31)

      let col: string
      if (bottomExposed) {
        col = rightExposed || h < 0.38 ? pal.bevel : pal.shade
      } else if (topExposed && rx <= r - 1) {
        col = leftExposed || h > 0.28 ? pal.hi : pal.light
      } else if (leftExposed) {
        col = h > 0.45 ? pal.light : pal.mid
      } else if (rightExposed) {
        col = pal.shade
      } else {
        const lightBias = (1 - ry / Math.max(1, rows.length - 1)) * 0.45 + (1 - rx / Math.max(1, maxX)) * 0.25
        const tone = lightBias + h * 0.45
        if (tone > 0.84) col = pal.light
        else if (tone > 0.46) col = pal.mid
        else col = pal.shade
      }
      px(ctx, ox + rx, oy + ry, 1, 1, col)
    }
  }

  // 3. 大石板内部一点克制的天然风化石脉（绝不画成脏污斑点）
  if (rows.length >= 7 && maxX >= 10) {
    const vy = Math.floor(rows.length * 0.5)
    const [vl, vr] = rows[vy]
    const vx = vl + 3 + (seed % Math.max(1, vr - vl - 6))
    px(ctx, ox + vx, oy + vy, 2, 1, pal.vein)
    if (seed % 2 === 0 && isInsideShape(rows, vx + 2, vy + 1)) {
      px(ctx, ox + vx + 2, oy + vy + 1, 1, 1, pal.vein)
    }
  }
}

/** 伴生小鹅卵石（与主步石错落搭配，营造真实手铺乡间小径节奏）。 */
function drawCompanionPebble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wide: boolean,
  palIdx: number,
  surface: 'dirt' | 'gravel',
): void {
  const pal = STONE_PALETTES[palIdx % STONE_PALETTES.length]
  const rim = surface === 'dirt' ? '#b39467' : '#bdb294'
  const w = wide ? 5 : 4
  px(ctx, x, y + 2, w, 1, rim)
  px(ctx, x + 1, y, w - 2, 1, pal.hi)
  px(ctx, x, y + 1, w, 1, pal.mid)
  px(ctx, x + w - 1, y + 1, 1, 1, pal.bevel)
}

/** 石缝间轻盈的小苔草芽（柔化石板边缘，自然融入草坪与泥径）。 */
function drawMossWisp(ctx: CanvasRenderingContext2D, x: number, y: number, blossom = false): void {
  px(ctx, x, y + 1, 3, 1, '#5d974e')
  px(ctx, x + 1, y, 2, 1, '#85bf62')
  if (blossom) px(ctx, x + 1, y, 1, 1, '#fff6db')
}

/** 庭院外缘手砌倒角暖青石矮缘（柔和去锐角，自然呼应碎石庭院）。 */
function drawSoftCurbStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, palIdx: number): void {
  const pal = STONE_PALETTES[palIdx % STONE_PALETTES.length]
  px(ctx, x + 1, y + h, Math.max(1, w - 2), 1, '#9d9379')
  px(ctx, x + 1, y, Math.max(1, w - 2), h, pal.mid)
  px(ctx, x, y + 1, w, Math.max(1, h - 2), pal.mid)
  px(ctx, x + 1, y, Math.max(1, w - 3), 1, pal.hi)
  px(ctx, x + w - 1, y + 1, 1, Math.max(1, h - 2), pal.bevel)
  px(ctx, x + 1, y + h - 1, Math.max(1, w - 2), 1, pal.bevel)
}

/** 绘制庭院手砌石缘、温润嵌石过渡与自然错落的南向步石小径。 */
export function paintGardenStonework(ctx: CanvasRenderingContext2D): void {
  // 1. 庭院外围逐块手砌暖青石矮缘（微差石色 + 柔和倒角 + 出入口自然留白）
  for (let x = 84, idx = 0; x <= 232; x += 12, idx++) {
    drawSoftCurbStone(ctx, x, 77, 10, 4, idx)
    if (x < 142 || x > 172) drawSoftCurbStone(ctx, x, 191, 10, 4, idx + 1)
  }
  for (let y = 85, idx = 0; y <= 181; y += 11, idx++) {
    if (y < 126 || y > 144) {
      drawSoftCurbStone(ctx, 76, y, 4, 9, idx)
      drawSoftCurbStone(ctx, 243, y, 4, 9, idx + 2)
    }
  }

  // 2. 庭院内部与左右侧联的浅嵌温润步石（克制疏朗、贴合碎石地面，不做生硬横条）
  for (const [sx, sy, shape, pal, flip] of [
    [112, 85, 5, 0, false], [162, 85, 5, 1, true], [212, 85, 5, 2, false],
    [77, 136, 5, 1, false], [244, 136, 5, 0, true],
    [112, 187, 5, 2, true], [212, 187, 5, 1, false],
  ] as const) {
    drawOrganicStone(ctx, sx, sy, shape, pal, sx + sy, 'gravel', flip)
  }
  // 庭院入口门槛拼石（一块宽润主石 + 两侧微石，柔和衔接碎石庭院与南向土径）
  drawOrganicStone(ctx, 162, 192, 0, 0, 11, 'gravel', false)
  drawCompanionPebble(ctx, 149, 192, true, 2, 'gravel')
  drawCompanionPebble(ctx, 172, 193, false, 1, 'gravel')

  // 3. 庭院石缘边角克制的小苔草点缀
  for (const [mx, my, bloom] of [
    [82, 80, false], [238, 80, false], [82, 189, false], [237, 189, true],
    [144, 193, false], [176, 193, true],
  ] as const) {
    drawMossWisp(ctx, mx, my, bloom)
  }

  // 4. 南向入园自然错落步石小径（左右交替落脚、大小石错拼 + 伴生小卵石 + 呼吸留白，彻底告别梯子感）
  const trailSteps: readonly {
    y: number
    dx: number
    shape: number
    pal: number
    flip: boolean
    pebble?: readonly [number, number, boolean]
    moss?: readonly [number, number, boolean]
  }[] = [
    { y: 205, dx: -3, shape: 1, pal: 1, flip: false, pebble: [8, 2, true], moss: [-10, 2, false] },
    { y: 219, dx: 4, shape: 3, pal: 0, flip: true, pebble: [-9, -1, false] },
    { y: 234, dx: -2, shape: 0, pal: 2, flip: false, moss: [9, 3, true] },
    { y: 250, dx: 4, shape: 2, pal: 1, flip: false, pebble: [-8, 3, true] },
    { y: 266, dx: -4, shape: 3, pal: 0, flip: false, pebble: [8, -2, false], moss: [-10, -2, false] },
    { y: 284, dx: 2, shape: 1, pal: 2, flip: true, moss: [9, 2, false] },
    { y: 302, dx: -3, shape: 0, pal: 1, flip: true, pebble: [9, 2, false] },
    { y: 320, dx: 4, shape: 4, pal: 0, flip: false, pebble: [-8, 1, true], moss: [8, -2, true] },
    { y: 338, dx: -2, shape: 3, pal: 2, flip: false },
    { y: 356, dx: 3, shape: 2, pal: 1, flip: true, pebble: [-8, 2, false], moss: [-10, 2, false] },
    { y: 375, dx: -3, shape: 1, pal: 0, flip: false, pebble: [8, 1, true] },
    { y: 394, dx: 2, shape: 2, pal: 2, flip: false },
    { y: 416, dx: -3, shape: 4, pal: 1, flip: true, pebble: [7, 2, false] },
    { y: 438, dx: 2, shape: 2, pal: 0, flip: false, moss: [-9, 1, false] },
  ]

  for (let i = 0; i < trailSteps.length; i++) {
    const s = trailSteps[i]
    const cx = Math.round(gardenTrailCenterX(s.y)) + s.dx
    drawOrganicStone(ctx, cx, s.y, s.shape, s.pal, i * 13 + 7, 'dirt', s.flip)
    if (s.pebble) {
      drawCompanionPebble(ctx, cx + s.pebble[0], s.y + s.pebble[1], s.pebble[2], s.pal + 1, 'dirt')
    }
    if (s.moss) {
      drawMossWisp(ctx, cx + s.moss[0], s.y + s.moss[1], s.moss[2])
    }
  }
}
