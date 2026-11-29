import Phaser from 'phaser'
import type { FlowerId, PlotStage } from '../../garden/types'

/**
 * 16-bit 星露谷风格花卉像素绘制引擎：
 * 同时供 Phaser 场景纹理与 React 图鉴/种子/花束弹窗生成像素级一致的花卉图标。
 */
export const FLOWER_IDS: readonly FlowerId[] = [
  'sunflower', 'daisy', 'bluebell', 'tulip', 'rose', 'lavender', 'lily', 'cotton',
]

export const FLOWER_SWATCH: Record<FlowerId, { main: string; light: string; shade: string; center: string }> = {
  sunflower: { main: '#f4b942', light: '#ffe682', shade: '#cc8824', center: '#5a311a' },
  daisy:     { main: '#fff8e8', light: '#ffffff', shade: '#d9ccb2', center: '#f2b83e' },
  bluebell:  { main: '#76b4e6', light: '#bfe4ff', shade: '#4d7fb5', center: '#fff7d6' },
  tulip:     { main: '#eb7d66', light: '#ffc484', shade: '#bd4d4b', center: '#ffe29c' },
  rose:      { main: '#ee88a0', light: '#ffd4df', shade: '#bd4e6b', center: '#fce4ec' },
  lavender:  { main: '#9f82d4', light: '#d6c6f7', shade: '#6f55a6', center: '#f2ebff' },
  lily:      { main: '#eef8ff', light: '#ffffff', shade: '#a9cce3', center: '#fff2a6' },
  cotton:    { main: '#fff8ee', light: '#ffffff', shade: '#d9ccbd', center: '#f2c1c8' },
}

const LEAF = '#569448'
const LEAF_LT = '#82bd60'
const LEAF_DK = '#376639'
const SOIL_DK = '#5c3822'
const SEED_COL = '#e6c58a'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

function drawBloomHead(ctx: CanvasRenderingContext2D, id: FlowerId, cx: number, topY: number): void {
  const s = FLOWER_SWATCH[id]
  if (id === 'sunflower') {
    px(ctx, cx - 5, topY + 2, 11, 7, s.shade)
    px(ctx, cx - 4, topY + 1, 9, 9, s.main)
    px(ctx, cx - 5, topY + 3, 11, 5, s.main)
    px(ctx, cx - 3, topY + 1, 7, 2, s.light)
    px(ctx, cx - 4, topY + 2, 2, 2, s.light)
    px(ctx, cx - 2, topY + 3, 5, 5, s.center)
    px(ctx, cx - 1, topY + 4, 2, 2, '#7d4a28')
    return
  }
  if (id === 'daisy') {
    // 三朵错落小雏菊
    for (const [dx, dy] of [[-4, 3], [4, 4], [0, 0]]) {
      px(ctx, cx + dx - 2, topY + dy + 1, 5, 3, s.shade)
      px(ctx, cx + dx - 1, topY + dy, 3, 5, s.main)
      px(ctx, cx + dx - 2, topY + dy + 1, 5, 2, s.light)
      px(ctx, cx + dx, topY + dy + 2, 1, 1, s.center)
    }
    return
  }
  if (id === 'bluebell') {
    // 弯曲花梗 + 三只垂铃蓝风铃
    px(ctx, cx - 1, topY + 1, 4, 1, LEAF)
    px(ctx, cx - 3, topY + 2, 3, 1, LEAF)
    for (const [dx, dy] of [[-4, 3], [0, 2], [3, 5]]) {
      px(ctx, cx + dx - 1, topY + dy, 3, 4, s.shade)
      px(ctx, cx + dx - 1, topY + dy, 3, 3, s.main)
      px(ctx, cx + dx - 2, topY + dy + 2, 5, 2, s.main)
      px(ctx, cx + dx - 1, topY + dy + 1, 2, 1, s.light)
      px(ctx, cx + dx, topY + dy + 4, 1, 1, s.center)
    }
    return
  }
  if (id === 'tulip') {
    px(ctx, cx - 3, topY + 2, 7, 7, s.shade)
    px(ctx, cx - 3, topY + 1, 2, 6, s.main)
    px(ctx, cx + 2, topY + 1, 2, 6, s.main)
    px(ctx, cx - 1, topY, 3, 8, s.main)
    px(ctx, cx - 2, topY + 1, 5, 3, s.light)
    px(ctx, cx, topY + 1, 1, 2, s.center)
    return
  }
  if (id === 'rose') {
    px(ctx, cx - 4, topY + 2, 9, 7, s.shade)
    px(ctx, cx - 3, topY + 1, 7, 7, s.main)
    px(ctx, cx - 4, topY + 3, 9, 4, s.main)
    px(ctx, cx - 2, topY + 2, 5, 4, s.light)
    px(ctx, cx - 1, topY + 3, 3, 2, s.shade)
    px(ctx, cx, topY + 3, 1, 1, s.center)
    return
  }
  if (id === 'lavender') {
    for (const [dx, dy] of [[-3, 2], [0, 0], [3, 3]]) {
      px(ctx, cx + dx, topY + dy + 1, 2, 8, s.shade)
      px(ctx, cx + dx - 1, topY + dy + 1, 3, 2, s.main)
      px(ctx, cx + dx - 1, topY + dy + 4, 3, 2, s.main)
      px(ctx, cx + dx - 1, topY + dy + 7, 3, 2, s.shade)
      px(ctx, cx + dx, topY + dy, 1, 2, s.light)
      px(ctx, cx + dx, topY + dy + 4, 1, 1, s.light)
    }
    return
  }
  if (id === 'lily') {
    px(ctx, cx - 2, topY + 1, 5, 1, LEAF_LT)
    for (const [dx, dy] of [[-3, 2], [2, 2], [-1, 5], [3, 6]]) {
      px(ctx, cx + dx - 1, topY + dy, 3, 3, s.shade)
      px(ctx, cx + dx - 1, topY + dy, 3, 2, s.main)
      px(ctx, cx + dx, topY + dy, 1, 2, s.light)
      px(ctx, cx + dx, topY + dy + 3, 1, 1, s.center)
    }
    return
  }
  // cotton: 软乎乎白熊棉花球
  for (const [dx, dy] of [[-3, 2], [3, 2], [0, 0]]) {
    px(ctx, cx + dx - 2, topY + dy + 1, 5, 4, s.shade)
    px(ctx, cx + dx - 2, topY + dy, 5, 3, s.main)
    px(ctx, cx + dx - 1, topY + dy, 3, 2, s.light)
  }
  px(ctx, cx - 1, topY + 5, 3, 2, '#8a5a38')
  px(ctx, cx, topY + 2, 1, 1, s.center)
}

/** 在 24×26 画布中绘制指定花种与成长阶段的 16-bit 像素精灵。 */
export function drawFlowerSprite(
  ctx: CanvasRenderingContext2D,
  id: FlowerId,
  stage: Exclude<PlotStage, 'empty'>,
  coNurtured = false,
): void {
  ctx.clearRect(0, 0, 24, 26)
  const cx = 12
  if (stage === 'seed') {
    px(ctx, cx - 5, 20, 11, 3, SOIL_DK)
    px(ctx, cx - 3, 19, 7, 2, '#73472c')
    px(ctx, cx - 2, 19, 2, 1, SEED_COL)
    px(ctx, cx + 1, 20, 2, 1, SEED_COL)
    px(ctx, cx - 1, 18, 2, 1, '#f4dfb2')
    return
  }
  if (stage === 'sprout') {
    px(ctx, cx - 3, 21, 7, 2, SOIL_DK)
    px(ctx, cx, 16, 1, 6, LEAF_DK)
    px(ctx, cx - 4, 15, 4, 2, LEAF)
    px(ctx, cx - 3, 14, 3, 1, LEAF_LT)
    px(ctx, cx + 1, 14, 4, 2, LEAF)
    px(ctx, cx + 2, 13, 3, 1, LEAF_LT)
    return
  }
  if (stage === 'bud') {
    const sw = FLOWER_SWATCH[id]
    px(ctx, cx - 3, 21, 7, 2, SOIL_DK)
    px(ctx, cx, 12, 2, 10, LEAF_DK)
    px(ctx, cx, 12, 1, 10, LEAF)
    px(ctx, cx - 5, 16, 5, 2, LEAF)
    px(ctx, cx - 4, 15, 3, 1, LEAF_LT)
    px(ctx, cx + 2, 15, 5, 2, LEAF)
    px(ctx, cx + 3, 14, 3, 1, LEAF_LT)
    // 含苞待放花蕾
    px(ctx, cx - 2, 8, 5, 5, LEAF_DK)
    px(ctx, cx - 1, 7, 3, 4, sw.main)
    px(ctx, cx, 7, 1, 2, sw.light)
    return
  }
  // bloom 盛开
  px(ctx, cx - 4, 22, 9, 2, 'rgba(42, 24, 14, 0.34)')
  px(ctx, cx, 11, 2, 12, LEAF_DK)
  px(ctx, cx, 11, 1, 12, LEAF)
  px(ctx, cx - 6, 17, 6, 2, LEAF)
  px(ctx, cx - 5, 16, 4, 1, LEAF_LT)
  px(ctx, cx + 2, 16, 6, 2, LEAF)
  px(ctx, cx + 3, 15, 4, 1, LEAF_LT)
  if (id === 'daisy' || id === 'lavender') {
    px(ctx, cx - 3, 13, 1, 8, LEAF_DK)
    px(ctx, cx + 3, 14, 1, 7, LEAF_DK)
  }
  drawBloomHead(ctx, id, cx, 3)

  if (coNurtured) {
    // 双人星光微闪烁四角星点
    px(ctx, 4, 4, 1, 3, '#fff6c2')
    px(ctx, 3, 5, 3, 1, '#fff6c2')
    px(ctx, 19, 6, 1, 3, '#ffe49e')
    px(ctx, 18, 7, 3, 1, '#ffe49e')
  }
}

export function flowerTextureKey(id: FlowerId, stage: Exclude<PlotStage, 'empty'>, coNurtured = false): string {
  return `garden-fl-${id}-${stage}${coNurtured ? '-star' : ''}`
}

export function ensureGardenFlowerTextures(scene: Phaser.Scene): void {
  const stages: Array<Exclude<PlotStage, 'empty'>> = ['seed', 'sprout', 'bud', 'bloom']
  for (const id of FLOWER_IDS) {
    for (const stage of stages) {
      for (const star of stage === 'bloom' ? [false, true] : [false]) {
        const key = flowerTextureKey(id, stage, star)
        if (scene.textures.exists(key)) continue
        const tex = scene.textures.createCanvas(key, 24, 26)
        if (!tex) continue
        drawFlowerSprite(tex.getContext(), id, stage, star)
        tex.refresh()
      }
    }
  }
}

const iconCache = new Map<string, string>()

/** 供 React UI 使用的像素花卉 DataURL（缓存复用，0 运行时重复绘制）。 */
export function getFlowerIconDataUrl(id: FlowerId, coNurtured = false, silhouette = false): string {
  const key = `${id}:${coNurtured ? 1 : 0}:${silhouette ? 1 : 0}`
  const hit = iconCache.get(key)
  if (hit) return hit
  if (typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width = 24
  canvas.height = 26
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  drawFlowerSprite(ctx, id, 'bloom', coNurtured && !silhouette)
  if (silhouette) {
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#8b6e55'
    ctx.fillRect(0, 0, 24, 26)
  }
  const url = canvas.toDataURL('image/png')
  iconCache.set(key, url)
  return url
}
