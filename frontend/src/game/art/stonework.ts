import { hash2 } from '../art'

export type StoneSurface = 'dirt' | 'gravel' | 'grass' | 'sand' | 'terrace' | 'snow'

export interface StonePalette {
  hi: string
  light: string
  mid: string
  shade: string
  bevel: string
  vein: string
}

// 三组天然海岛暖灰/砂岩/石灰岩色阶（主岛与海风花圃完全同源）
export const STONE_PALETTES: readonly StonePalette[] = [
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

const SURFACE_SEAMS: Record<StoneSurface, readonly [string, string]> = {
  dirt: ['#bb9c6e', '#a5865a'],
  gravel: ['#c3b89a', '#afa385'],
  grass: ['#669e52', '#4f8542'],
  sand: ['#cfb687', '#b59a6b'],
  terrace: ['#b8ad90', '#9f9478'],
  snow: ['#b2c8dc', '#94b1cc'],
}

// 10 种手工修边的天然步石轮廓：0–5 适合花圃中大尺幅，6–9 适合主岛紧凑尺幅
export const ORGANIC_STONE_SHAPES: readonly (readonly (readonly [number, number])[])[] = [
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
  // 5: 扁平嵌步石（11×5）
  [[2, 8], [1, 9], [0, 10], [1, 9], [2, 8]],
  // 6: 主岛宽润圆石（9×5）
  [[2, 6], [1, 7], [0, 8], [1, 7], [2, 6]],
  // 7: 主岛微斜青石（8×5）
  [[1, 5], [0, 6], [0, 7], [1, 7], [2, 5]],
  // 8: 主岛轻巧卵扁石（7×4）
  [[2, 4], [0, 5], [0, 6], [1, 5]],
  // 9: 主岛庭院/门槛拼石（10×5）
  [[2, 7], [1, 8], [0, 9], [0, 9], [1, 8]],
]

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

function isInsideShape(rows: readonly (readonly [number, number])[], rx: number, ry: number): boolean {
  if (ry < 0 || ry >= rows.length) return false
  const [l, r] = rows[ry]
  return rx >= l && rx <= r
}

/** 绘制一块嵌入地面的手工自然步石（柔和土缝压边 + 受光倒角 + 微砾纹理 + 浅石脉）。 */
export function drawOrganicStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shapeIdx: number,
  palIdx: number,
  seed: number,
  surface: StoneSurface,
  flipX = false,
  offsetX = 0,
  offsetY = 0,
): void {
  const rawRows = ORGANIC_STONE_SHAPES[shapeIdx % ORGANIC_STONE_SHAPES.length]
  const maxX = Math.max(...rawRows.map(([, r]) => r))
  const rows = flipX ? rawRows.map(([l, r]) => [maxX - r, maxX - l] as const) : rawRows
  const pal = STONE_PALETTES[palIdx % STONE_PALETTES.length]
  const [seamRim, seamDeep] = SURFACE_SEAMS[surface]
  const ox = Math.floor(x - maxX / 2) + offsetX
  const oy = Math.floor(y - rows.length / 2) + offsetY

  // 1. 贴地土缝压边（让石头嵌进地面，绝无悬浮脏影）
  for (let ry = 0; ry < rows.length; ry++) {
    const [l, r] = rows[ry]
    px(ctx, ox + l, oy + ry + 1, r - l + 1, 1, ry >= rows.length - 2 ? seamDeep : seamRim)
    if (!isInsideShape(rows, r + 1, ry)) {
      px(ctx, ox + r + 1, oy + ry, 1, 1, seamRim)
    }
  }

  // 2. 逐像素天然石面：左上受光倒角 + 微砾层次 + 右下厚度折边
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

  // 3. 中大石板内部一点克制的天然风化石脉
  if (rows.length >= 5 && maxX >= 8) {
    const vy = Math.floor(rows.length * 0.5)
    const [vl, vr] = rows[vy]
    if (vr - vl >= 5) {
      const vx = vl + 2 + (seed % Math.max(1, vr - vl - 4))
      px(ctx, ox + vx, oy + vy, 2, 1, pal.vein)
      if (rows.length >= 7 && seed % 2 === 0 && isInsideShape(rows, vx + 2, vy + 1)) {
        px(ctx, ox + vx + 2, oy + vy + 1, 1, 1, pal.vein)
      }
    }
  }
}

/** 伴生小鹅卵石（与主步石错落搭配，营造真实手铺乡间小径节奏）。 */
export function drawCompanionPebble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wide: boolean,
  palIdx: number,
  surface: StoneSurface,
  offsetX = 0,
  offsetY = 0,
): void {
  const pal = STONE_PALETTES[palIdx % STONE_PALETTES.length]
  const [rim] = SURFACE_SEAMS[surface]
  const w = wide ? 5 : 4
  const ox = Math.floor(x) + offsetX
  const oy = Math.floor(y) + offsetY
  px(ctx, ox, oy + 2, w, 1, rim)
  px(ctx, ox + 1, oy, w - 2, 1, pal.hi)
  px(ctx, ox, oy + 1, w, 1, pal.mid)
  px(ctx, ox + w - 1, oy + 1, 1, 1, pal.bevel)
}

/** 石缝间轻盈的小苔草芽（冬季自动转为霜雪芽与冬青红果）。 */
export function drawMossWisp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  blossom = false,
  offsetX = 0,
  offsetY = 0,
  winter = false,
): void {
  const ox = Math.floor(x) + offsetX
  const oy = Math.floor(y) + offsetY
  if (winter) {
    px(ctx, ox, oy + 1, 3, 1, '#9ab8d4')
    px(ctx, ox + 1, oy, 2, 1, '#eef5fc')
    if (blossom) px(ctx, ox + 1, oy, 1, 1, '#d94848')
    return
  }
  px(ctx, ox, oy + 1, 3, 1, '#5d974e')
  px(ctx, ox + 1, oy, 2, 1, '#85bf62')
  if (blossom) px(ctx, ox + 1, oy, 1, 1, '#fff6db')
}

/** 庭院外缘手砌倒角暖青石矮缘（柔和去锐角，自然呼应碎石庭院）。 */
export function drawSoftCurbStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palIdx: number,
  offsetX = 0,
  offsetY = 0,
): void {
  const pal = STONE_PALETTES[palIdx % STONE_PALETTES.length]
  const ox = Math.floor(x) + offsetX
  const oy = Math.floor(y) + offsetY
  px(ctx, ox + 1, oy + h, Math.max(1, w - 2), 1, '#9d9379')
  px(ctx, ox + 1, oy, Math.max(1, w - 2), h, pal.mid)
  px(ctx, ox, oy + 1, w, Math.max(1, h - 2), pal.mid)
  px(ctx, ox + 1, oy, Math.max(1, w - 3), 1, pal.hi)
  px(ctx, ox + w - 1, oy + 1, 1, Math.max(1, h - 2), pal.bevel)
  px(ctx, ox + 1, oy + h - 1, Math.max(1, w - 2), 1, pal.bevel)
}
