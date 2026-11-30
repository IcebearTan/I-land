import type Phaser from 'phaser'
import type { FlowerId, PlotStage } from '../../garden/types'
import { FLOWER_IDS, FLOWER_SWATCH } from './gardenFlowers'

const LEAF = '#569448'
const LEAF_LT = '#82bd60'
const LEAF_DK = '#376639'
const SOIL_DK = '#5c3822'
const SEED_COL = '#e6c58a'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

function drawCompactBloom(ctx: CanvasRenderingContext2D, id: FlowerId, cx: number, topY: number, wide: boolean): void {
  const s = FLOWER_SWATCH[id]
  if (id === 'sunflower') {
    const r = wide ? 4 : 3
    px(ctx, cx - r, topY + 1, r * 2 + 1, r * 2 - 1, s.shade)
    px(ctx, cx - r + 1, topY, r * 2 - 1, r * 2 + 1, s.main)
    px(ctx, cx - r, topY + 2, r * 2 + 1, r * 2 - 3, s.main)
    px(ctx, cx - r + 1, topY, r + 2, 2, s.light)
    px(ctx, cx - 1, topY + 2, 3, 3, s.center)
    px(ctx, cx - 1, topY + 2, 1, 1, '#7d4a28')
    return
  }
  if (id === 'daisy') {
    const pts = wide ? [[-3, 2], [3, 3], [0, 0]] : [[-2, 2], [2, 2], [0, 0]]
    for (const [dx, dy] of pts) {
      px(ctx, cx + dx - 1, topY + dy, 3, 3, s.main)
      px(ctx, cx + dx - 2, topY + dy + 1, 5, 1, s.shade)
      px(ctx, cx + dx - 1, topY + dy, 3, 1, s.light)
      px(ctx, cx + dx, topY + dy + 1, 1, 1, s.center)
    }
    return
  }
  if (id === 'bluebell') {
    px(ctx, cx - 1, topY, 3, 1, LEAF)
    for (const [dx, dy] of wide ? [[-3, 2], [0, 1], [3, 3]] : [[-2, 2], [1, 1], [2, 3]]) {
      px(ctx, cx + dx - 1, topY + dy, 3, 3, s.main)
      px(ctx, cx + dx - 1, topY + dy + 2, 3, 1, s.shade)
      px(ctx, cx + dx - 1, topY + dy, 1, 1, s.light)
      px(ctx, cx + dx, topY + dy + 3, 1, 1, s.center)
    }
    return
  }
  if (id === 'tulip') {
    px(ctx, cx - 2, topY + 1, 5, 5, s.shade)
    px(ctx, cx - 2, topY, 2, 5, s.main)
    px(ctx, cx + 1, topY, 2, 5, s.main)
    px(ctx, cx - 1, topY + 1, 3, 4, s.main)
    px(ctx, cx - 1, topY + 1, 3, 2, s.light)
    px(ctx, cx, topY + 1, 1, 1, s.center)
    return
  }
  if (id === 'rose') {
    const r = wide ? 3 : 2
    px(ctx, cx - r, topY + 1, r * 2 + 1, r * 2, s.shade)
    px(ctx, cx - r + 1, topY, r * 2 - 1, r * 2, s.main)
    px(ctx, cx - r, topY + 2, r * 2 + 1, r, s.main)
    px(ctx, cx - 1, topY + 1, 3, 2, s.light)
    px(ctx, cx, topY + 2, 1, 1, s.center)
    return
  }
  if (id === 'lavender') {
    for (const [dx, dy] of [[-2, 1], [0, 0], [2, 2]]) {
      px(ctx, cx + dx, topY + dy, 2, 6, s.shade)
      px(ctx, cx + dx, topY + dy, 2, 2, s.main)
      px(ctx, cx + dx, topY + dy + 3, 2, 2, s.main)
      px(ctx, cx + dx, topY + dy, 1, 1, s.light)
    }
    return
  }
  if (id === 'lily') {
    px(ctx, cx - 1, topY, 3, 1, LEAF_LT)
    for (const [dx, dy] of [[-2, 1], [2, 1], [0, 3]]) {
      px(ctx, cx + dx - 1, topY + dy, 3, 2, s.main)
      px(ctx, cx + dx, topY + dy, 1, 1, s.light)
      px(ctx, cx + dx, topY + dy + 2, 1, 1, s.center)
    }
    return
  }
  // cotton
  for (const [dx, dy] of [[-2, 1], [2, 1], [0, 0]]) {
    px(ctx, cx + dx - 1, topY + dy + 1, 3, 3, s.shade)
    px(ctx, cx + dx - 1, topY + dy, 3, 2, s.main)
    px(ctx, cx + dx, topY + dy, 2, 1, s.light)
  }
  px(ctx, cx - 1, topY + 4, 3, 1, '#8a5a38')
}

/** 14×16 原生整数网格缩微花卉（专供主岛花床 1.0× 零缩放渲染，消除 0.62× 畸变）。 */
export function drawMiniFlowerSprite(
  ctx: CanvasRenderingContext2D,
  id: FlowerId,
  stage: Exclude<PlotStage, 'empty'>,
  coNurtured = false,
): void {
  ctx.clearRect(0, 0, 14, 16)
  const cx = 7
  if (stage === 'seed') {
    px(ctx, cx - 3, 13, 7, 2, SOIL_DK)
    px(ctx, cx - 2, 12, 5, 1, '#73472c')
    px(ctx, cx - 1, 12, 2, 1, SEED_COL)
    px(ctx, cx + 1, 13, 1, 1, '#f4dfb2')
    return
  }
  if (stage === 'sprout') {
    px(ctx, cx - 2, 14, 5, 1, SOIL_DK)
    px(ctx, cx, 10, 1, 4, LEAF_DK)
    px(ctx, cx - 3, 9, 3, 2, LEAF)
    px(ctx, cx - 2, 9, 2, 1, LEAF_LT)
    px(ctx, cx + 1, 8, 3, 2, LEAF)
    px(ctx, cx + 2, 8, 2, 1, LEAF_LT)
    return
  }
  if (stage === 'bud') {
    const sw = FLOWER_SWATCH[id]
    px(ctx, cx - 2, 14, 5, 1, SOIL_DK)
    px(ctx, cx, 8, 1, 6, LEAF_DK)
    px(ctx, cx - 3, 10, 3, 2, LEAF)
    px(ctx, cx + 1, 10, 3, 2, LEAF)
    px(ctx, cx - 1, 5, 3, 4, LEAF_DK)
    px(ctx, cx - 1, 4, 3, 3, sw.main)
    px(ctx, cx, 4, 1, 1, sw.light)
    return
  }
  // bloom
  px(ctx, cx - 2, 14, 5, 1, 'rgba(42, 24, 14, 0.34)')
  px(ctx, cx, 7, 1, 8, LEAF_DK)
  px(ctx, cx - 3, 11, 3, 2, LEAF)
  px(ctx, cx - 2, 10, 2, 1, LEAF_LT)
  px(ctx, cx + 1, 10, 3, 2, LEAF)
  px(ctx, cx + 2, 9, 2, 1, LEAF_LT)
  drawCompactBloom(ctx, id, cx, 2, false)
  if (coNurtured) {
    px(ctx, 2, 2, 1, 3, '#fff6c2')
    px(ctx, 1, 3, 3, 1, '#fff6c2')
    px(ctx, 11, 4, 1, 1, '#ffe49e')
  }
}

/** 18×20 原生整数网格花瓶插花（专供花圃工作台红陶花瓶 1.0× 零缩放渲染，消除 0.75× 畸变）。 */
export function drawVaseFlowerSprite(ctx: CanvasRenderingContext2D, id: FlowerId, coNurtured = false): void {
  ctx.clearRect(0, 0, 18, 20)
  const cx = 9
  px(ctx, cx, 9, 2, 10, LEAF_DK)
  px(ctx, cx, 9, 1, 10, LEAF)
  px(ctx, cx - 4, 13, 4, 2, LEAF)
  px(ctx, cx - 3, 12, 3, 1, LEAF_LT)
  px(ctx, cx + 2, 12, 4, 2, LEAF)
  px(ctx, cx + 3, 11, 3, 1, LEAF_LT)
  drawCompactBloom(ctx, id, cx, 2, true)
  if (coNurtured) {
    px(ctx, 3, 3, 1, 3, '#fff6c2')
    px(ctx, 2, 4, 3, 1, '#fff6c2')
    px(ctx, 14, 5, 1, 3, '#ffe49e')
    px(ctx, 13, 6, 3, 1, '#ffe49e')
  }
}

export function miniFlowerTextureKey(id: FlowerId, stage: Exclude<PlotStage, 'empty'>, coNurtured = false): string {
  return `island-fl-mini-${id}-${stage}${coNurtured ? '-star' : ''}`
}

export function vaseFlowerTextureKey(id: FlowerId, coNurtured = false): string {
  return `garden-vase-fl-${id}${coNurtured ? '-star' : ''}`
}

export function ensureMiniFlowerTextures(scene: Phaser.Scene): void {
  const stages: Array<Exclude<PlotStage, 'empty'>> = ['seed', 'sprout', 'bud', 'bloom']
  for (const id of FLOWER_IDS) {
    for (const stage of stages) {
      for (const star of stage === 'bloom' ? [false, true] : [false]) {
        const key = miniFlowerTextureKey(id, stage, star)
        if (scene.textures.exists(key)) continue
        const tex = scene.textures.createCanvas(key, 14, 16)
        if (!tex) continue
        drawMiniFlowerSprite(tex.getContext(), id, stage, star)
        tex.refresh()
      }
    }
  }
}

export function ensureVaseFlowerTextures(scene: Phaser.Scene): void {
  for (const id of FLOWER_IDS) {
    for (const star of [false, true]) {
      const key = vaseFlowerTextureKey(id, star)
      if (scene.textures.exists(key)) continue
      const tex = scene.textures.createCanvas(key, 18, 20)
      if (!tex) continue
      drawVaseFlowerSprite(tex.getContext(), id, star)
      tex.refresh()
    }
  }
}
