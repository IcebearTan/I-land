import type {
  CapsuleMarkerStyle,
  CapsulePatinaStage,
  CapsuleUnlockMode,
} from '../../capsules/types'

export const STAGE_W = 192
export const STAGE_H = 128
export const PREVIEW_W = 96
export const PREVIEW_H = 68

export const PATINA_COPY: Record<CapsulePatinaStage, { badge: string; desc: string }> = {
  fresh: {
    badge: '崭新小铁盒',
    desc: '盒身崭新锃亮，像是没多久前才悄悄埋下的。',
  },
  settled: {
    badge: '微旧包浆盒',
    desc: '盒身染了些微泥土气息，已经在树根下静静待了一阵子。',
  },
  weathered: {
    badge: '苔痕风化盒',
    desc: '盒盖边缘生出了淡淡苔痕与旧锈，藏着一段沉淀许久的心意。',
  },
  aged: {
    badge: '岁月古匣',
    desc: '盒身满是岁月的苔影与风霜，是一份跨越季节的漫长等待。',
  },
}

interface PatinaPalette {
  outline: string
  body: string
  bodyHi: string
  bodyMid: string
  bodyDark: string
  trim: string
  trimDark: string
  wax: string
  waxHi: string
  rust?: string
  moss?: string
  mossHi?: string
}

const PALETTES: Record<CapsulePatinaStage, PatinaPalette> = {
  fresh: {
    outline: '#4a2614',
    body: '#d88c4b',
    bodyHi: '#f4c17a',
    bodyMid: '#be7036',
    bodyDark: '#8c4c22',
    trim: '#f7de97',
    trimDark: '#b88537',
    wax: '#c94038',
    waxHi: '#ec7469',
  },
  settled: {
    outline: '#422414',
    body: '#b87946',
    bodyHi: '#d6a06a',
    bodyMid: '#9a6033',
    bodyDark: '#6f4222',
    trim: '#d6b67a',
    trimDark: '#926f3b',
    wax: '#a93b36',
    waxHi: '#ce665d',
  },
  weathered: {
    outline: '#362115',
    body: '#916a4b',
    bodyHi: '#b18b68',
    bodyMid: '#765339',
    bodyDark: '#533825',
    trim: '#a4ab88',
    trimDark: '#687053',
    wax: '#8d3e39',
    waxHi: '#b1635b',
    rust: '#64947e',
    moss: '#638c42',
    mossHi: '#85ad58',
  },
  aged: {
    outline: '#291c15',
    body: '#6e5746',
    bodyHi: '#8b725e',
    bodyMid: '#584436',
    bodyDark: '#3f2f24',
    trim: '#7d8e7a',
    trimDark: '#4d5c4c',
    wax: '#703533',
    waxHi: '#935550',
    rust: '#548774',
    moss: '#527e37',
    mossHi: '#78a54e',
  },
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3
const easeInOut = (t: number) => {
  const x = clamp01(t)
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function drawMarker(ctx: CanvasRenderingContext2D, cx: number, groundY: number, style: CapsuleMarkerStyle, scale = 1) {
  if (scale <= 0.05) return
  const y = Math.round(groundY - (1 - scale) * 3)
  if (style === 'soil') {
    px(ctx, cx - 10, y - 2, 20, 3, '#4f2d19')
    px(ctx, cx - 8, y - 4, 16, 3, '#724528')
    px(ctx, cx - 5, y - 5, 10, 2, '#8b5734')
    px(ctx, cx - 3, y - 4, 2, 1, '#a97046')
    px(ctx, cx + 4, y - 3, 2, 1, '#3b2011')
  } else if (style === 'pebble') {
    px(ctx, cx - 8, y - 3, 9, 4, '#5e5650')
    px(ctx, cx - 7, y - 4, 7, 3, '#9c958c')
    px(ctx, cx - 6, y - 4, 3, 1, '#c9c2b8')
    px(ctx, cx + 2, y - 2, 6, 3, '#524b46')
    px(ctx, cx + 3, y - 3, 4, 2, '#877f76')
    px(ctx, cx + 3, y - 3, 2, 1, '#b5ada3')
  } else {
    px(ctx, cx - 1, y - 4, 2, 4, '#446a2c')
    px(ctx, cx - 5, y - 6, 4, 3, '#679941')
    px(ctx, cx + 1, y - 6, 4, 3, '#679941')
    px(ctx, cx - 2, y - 8, 4, 3, '#7db252')
    px(ctx, cx - 4, y - 6, 2, 1, '#98ca67')
    px(ctx, cx - 1, y - 8, 2, 1, '#98ca67')
    px(ctx, cx + 2, y - 6, 2, 1, '#98ca67')
  }
}

function drawGoldLock(ctx: CanvasRenderingContext2D, cx: number, cy: number, pop = 0) {
  const ox = Math.round(pop * 7)
  const oy = Math.round(-pop * 5 + pop * pop * 8)
  const x = Math.round(cx - 4 + ox)
  const y = Math.round(cy + oy)
  px(ctx, x + 1, y - 4, 6, 1, '#5a3a14')
  px(ctx, x + 1, y - 3, 1, 3, '#e2be67')
  px(ctx, x + 6, y - 3, 1, 3, '#c89b3c')
  px(ctx, x, y, 8, 7, '#5a3a14')
  px(ctx, x + 1, y + 1, 6, 5, '#e8be58')
  px(ctx, x + 1, y + 1, 5, 1, '#fae39c')
  px(ctx, x + 3, y + 3, 2, 2, '#5a3a14')
}

interface TinBoxOpts {
  lidOpen: number
  locked: boolean
  sealVisible: boolean
  lockPop?: number
  shakeX?: number
  dustAlpha?: number
  glow?: number
}

function drawTinBox(ctx: CanvasRenderingContext2D, cx: number, cy: number, patina: CapsulePatinaStage, opts: TinBoxOpts) {
  const pal = PALETTES[patina]
  const x = Math.round(cx - 22 + (opts.shakeX ?? 0))
  const y = Math.round(cy - 14)
  const w = 44
  const h = 26

  // 底部阴影
  px(ctx, x + 2, y + h, w - 4, 2, 'rgba(26, 15, 10, 0.45)')

  // 掀开的盒盖（在盒身后方）
  const openShift = Math.round(easeOut(opts.lidOpen) * 11)
  if (opts.lidOpen > 0.05) {
    const lidH = Math.max(5, Math.round(4 + easeOut(opts.lidOpen) * 7))
    const lidY = y - openShift
    px(ctx, x + 1, lidY, w - 2, lidH, pal.outline)
    px(ctx, x + 2, lidY + 1, w - 4, Math.max(2, lidH - 2), pal.bodyDark)
    px(ctx, x + 3, lidY + 1, w - 6, 1, pal.trim)
  }

  // 盒身外框与主体
  px(ctx, x + 1, y + 6, w - 2, h - 6, pal.outline)
  px(ctx, x, y + 7, w, h - 8, pal.outline)
  px(ctx, x + 2, y + 8, w - 4, h - 10, pal.body)
  px(ctx, x + 2, y + 8, w - 4, 2, pal.bodyHi)
  px(ctx, x + 2, y + h - 5, w - 4, 3, pal.bodyDark)
  px(ctx, x + 3, y + 14, w - 6, 2, pal.trim)
  px(ctx, x + 3, y + 16, w - 6, 1, pal.trimDark)
  // 盒角铆钉
  px(ctx, x + 4, y + 10, 2, 2, pal.trim)
  px(ctx, x + w - 6, y + 10, 2, 2, pal.trim)
  px(ctx, x + 4, y + h - 7, 2, 2, pal.trimDark)
  px(ctx, x + w - 6, y + h - 7, 2, 2, pal.trimDark)

  // 敞开盒口内部深暖色（承接落入或浮起的信笺）
  if (opts.lidOpen > 0.05) {
    px(ctx, x + 2, y + 5, w - 4, 5, pal.outline)
    px(ctx, x + 3, y + 6, w - 6, 3, '#3b2113')
    if ((opts.glow ?? 0) > 0.05) {
      ctx.save()
      ctx.globalAlpha = clamp01(opts.glow ?? 0) * 0.9
      px(ctx, x + 5, y + 6, w - 10, 3, '#fae39c')
      ctx.restore()
    }
  } else {
    // 闭合盒盖
    px(ctx, x, y + 1, w, 9, pal.outline)
    px(ctx, x + 1, y, w - 2, 10, pal.outline)
    px(ctx, x + 2, y + 1, w - 4, 7, pal.body)
    px(ctx, x + 3, y + 1, w - 6, 2, pal.bodyHi)
    px(ctx, x + 2, y + 6, w - 4, 2, pal.bodyMid)
    px(ctx, x + 2, y + 8, w - 4, 1, pal.trim)
  }

  // 四阶风化专属细节（绝不显示日期，全靠盒面质感传递时间感）
  if (patina === 'fresh') {
    px(ctx, x + 6, y + 2, 8, 1, '#fff1c9')
    px(ctx, x + 4, y + h - 3, 2, 1, '#6b4124')
    px(ctx, x + w - 7, y + h - 3, 2, 1, '#5a351c')
  } else if (patina === 'settled') {
    px(ctx, x + 9, y + 11, 5, 1, pal.bodyDark)
    px(ctx, x + 28, y + 18, 4, 1, pal.bodyHi)
    px(ctx, x + 3, y + h - 4, 5, 2, '#5e3a20')
    px(ctx, x + w - 9, y + h - 4, 4, 2, '#5e3a20')
    if (opts.lidOpen <= 0.05) px(ctx, x + 12, y + 3, 4, 1, '#6c4427')
  } else if (patina === 'weathered') {
    if (pal.rust) {
      px(ctx, x + 5, y + 11, 5, 3, pal.rust)
      px(ctx, x + w - 11, y + 17, 6, 3, pal.rust)
      px(ctx, x + 14, y + h - 5, 4, 2, pal.rust)
    }
    if (pal.moss && pal.mossHi) {
      px(ctx, x + 2, y + h - 5, 6, 3, pal.moss)
      px(ctx, x + 3, y + h - 6, 3, 2, pal.mossHi)
      if (opts.lidOpen <= 0.05) {
        px(ctx, x + w - 11, y + 1, 7, 3, pal.moss)
        px(ctx, x + w - 10, y + 1, 4, 1, pal.mossHi)
        // 盒盖粘着一片干枯秋叶
        px(ctx, x + 8, y + 1, 5, 2, '#b86832')
        px(ctx, x + 9, y, 3, 1, '#d88c48')
      }
    }
  } else if (patina === 'aged') {
    if (pal.rust) {
      px(ctx, x + 4, y + 10, 7, 4, pal.rust)
      px(ctx, x + w - 13, y + 15, 8, 4, pal.rust)
      px(ctx, x + 15, y + h - 6, 6, 3, pal.rust)
    }
    if (pal.moss && pal.mossHi) {
      px(ctx, x + 1, y + h - 6, 9, 4, pal.moss)
      px(ctx, x + 2, y + h - 7, 6, 2, pal.mossHi)
      px(ctx, x + w - 9, y + h - 5, 7, 3, pal.moss)
      if (opts.lidOpen <= 0.05) {
        px(ctx, x + 3, y + 1, 10, 3, pal.moss)
        px(ctx, x + 5, y, 6, 2, pal.mossHi)
        px(ctx, x + w - 10, y + 2, 7, 3, pal.moss)
        // 盒角悄然生出一朵微亮像素小花
        px(ctx, x + 7, y - 2, 3, 3, '#f6e18b')
        px(ctx, x + 8, y - 1, 1, 1, '#e6836c')
        px(ctx, x + 5, y - 1, 1, 1, '#fff5cc')
      }
    }
  }

  // 红火漆印或封存金锁
  if (opts.sealVisible && opts.lidOpen <= 0.15) {
    const sx = x + 19
    const sy = y + 7
    px(ctx, sx, sy, 6, 6, pal.outline)
    px(ctx, sx + 1, sy + 1, 4, 4, pal.wax)
    px(ctx, sx + 1, sy + 1, 2, 1, pal.waxHi)
  }
  if (opts.locked) {
    drawGoldLock(ctx, cx, y + 10, opts.lockPop ?? 0)
  }

  // 刚出土时的浮尘点
  if ((opts.dustAlpha ?? 0) > 0.04) {
    ctx.save()
    ctx.globalAlpha = clamp01(opts.dustAlpha ?? 0)
    px(ctx, x + 7, y + 4, 3, 1, '#9c6e46')
    px(ctx, x + 25, y + 3, 4, 1, '#845834')
    px(ctx, x + 32, y + 12, 2, 2, '#7d5231')
    ctx.restore()
  }
}

function drawNoteAndPhoto(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  hasNote: boolean,
  hasPhoto: boolean,
  alpha = 1,
) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha = clamp01(alpha)
  const both = hasNote && hasPhoto
  if (hasNote) {
    const nx = Math.round(cx - (both ? 17 : 8))
    const ny = Math.round(y)
    px(ctx, nx, ny, 16, 12, '#4a2a16')
    px(ctx, nx + 1, ny + 1, 14, 10, '#f7e9c4')
    px(ctx, nx + 2, ny + 3, 10, 1, '#c89f68')
    px(ctx, nx + 2, ny + 6, 12, 1, '#c89f68')
    px(ctx, nx + 2, ny + 9, 8, 1, '#c89f68')
    px(ctx, nx + 11, ny + 8, 2, 2, '#c94038')
  }
  if (hasPhoto) {
    const fx = Math.round(cx + (both ? 2 : -8))
    const fy = Math.round(y - 1)
    px(ctx, fx, fy, 16, 14, '#4a2a16')
    px(ctx, fx + 1, fy + 1, 14, 12, '#fbf4e2')
    px(ctx, fx + 2, fy + 2, 12, 8, '#7ab4c7')
    px(ctx, fx + 2, fy + 7, 12, 3, '#639344')
    px(ctx, fx + 9, fy + 3, 3, 2, '#fae29c')
    px(ctx, fx + 4, fy + 4, 3, 3, '#446d2c')
  }
  ctx.restore()
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, groundY: number) {
  px(ctx, 0, 0, w, groundY, '#23191d')
  px(ctx, 0, Math.round(groundY * 0.4), w, groundY, '#2f2224')
  px(ctx, 0, groundY - 14, w, 14, '#3d2c25')
  // 两侧古树树根剪影
  px(ctx, 0, 0, 14, groundY, '#3a2216')
  px(ctx, 14, groundY - 18, 12, 18, '#4e2f1d')
  px(ctx, 26, groundY - 8, 10, 8, '#4e2f1d')
  px(ctx, w - 14, 0, 14, groundY, '#3a2216')
  px(ctx, w - 26, groundY - 16, 12, 16, '#4e2f1d')
  px(ctx, w - 36, groundY - 7, 10, 7, '#4e2f1d')
  // 草缘与树根土壤剖面
  px(ctx, 0, groundY - 3, w, 4, '#567c3b')
  px(ctx, 0, groundY - 2, w, 2, '#719b4a')
  px(ctx, 0, groundY + 1, w, h - groundY, '#5b3720')
  px(ctx, 0, groundY + 4, w, h - groundY - 4, '#472917')
  px(ctx, 0, groundY + 18, w, h - groundY - 18, '#361e11')
  // 像素泥土纹理与小石子
  const specks = [
    [22, 8, 3, 2, '#6f4528'],
    [48, 15, 2, 2, '#7d5232'],
    [136, 10, 3, 2, '#6f4528'],
    [158, 22, 4, 2, '#5a351e'],
    [76, 28, 3, 2, '#5e3a20'],
    [116, 26, 2, 2, '#7a4e2f'],
  ] as const
  for (const [sx, sy, sw, sh, col] of specks) {
    if (sx < w && groundY + sy < h) px(ctx, sx, groundY + sy, sw, sh, col)
  }
}

function drawSparkles(ctx: CanvasRenderingContext2D, cx: number, cy: number, phase: number, count: number, spread = 46) {
  for (let i = 0; i < count; i++) {
    const seed = i * 1.91
    const p = (phase + i * 0.17) % 1
    const sx = cx + Math.sin(seed * 3.1) * spread * (0.4 + p * 0.6)
    const sy = cy - p * 34 + Math.cos(seed * 2.3) * 6
    const alpha = Math.sin(p * Math.PI)
    if (alpha <= 0.1) continue
    ctx.save()
    ctx.globalAlpha = alpha
    const col = i % 2 === 0 ? '#fae39c' : '#fff5d4'
    px(ctx, sx, sy, 2, 2, col)
    if (alpha > 0.65) {
      px(ctx, sx - 1, sy, 4, 1, col)
      px(ctx, sx, sy - 1, 1, 4, col)
    }
    ctx.restore()
  }
}

export function drawCapsuleBoxPreview(
  ctx: CanvasRenderingContext2D,
  patina: CapsulePatinaStage,
  locked: boolean,
  marker: CapsuleMarkerStyle,
): void {
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H)
  drawBackdrop(ctx, PREVIEW_W, PREVIEW_H, 50)
  drawTinBox(ctx, PREVIEW_W / 2, 42, patina, {
    lidOpen: 0,
    locked,
    sealVisible: !locked,
    dustAlpha: patina === 'fresh' ? 0 : 0.45,
  })
  drawMarker(ctx, PREVIEW_W / 2 + 28, 52, marker, 1)
  if (patina === 'aged') {
    drawSparkles(ctx, PREVIEW_W / 2, 30, 0.35, 4, 24)
  }
}

export interface CeremonyFrameOpts {
  patina: CapsulePatinaStage
  marker: CapsuleMarkerStyle
  unlockMode: CapsuleUnlockMode
  hasNote: boolean
  hasPhoto: boolean
}

export function renderPackFrame(ctx: CanvasRenderingContext2D, rawT: number, opts: CeremonyFrameOpts): void {
  const t = clamp01(rawT)
  const cx = STAGE_W / 2
  const groundY = 82
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, STAGE_W, STAGE_H)
  drawBackdrop(ctx, STAGE_W, STAGE_H, groundY)

  // 泥土坑槽（埋入前后可见）
  const sinkP = t > 0.58 ? easeInOut((t - 0.58) / 0.27) : 0
  const pitAlpha = t > 0.55 && t < 0.9 ? Math.sin(clamp01((t - 0.55) / 0.35) * Math.PI) : 0
  if (pitAlpha > 0.05) {
    ctx.save()
    ctx.globalAlpha = pitAlpha
    px(ctx, cx - 26, groundY - 1, 52, 5, '#2b170d')
    ctx.restore()
  }

  // 计算盒体位置、开盖程度与封缄状态
  const boxY = 66 + sinkP * 32
  let lidOpen = 1
  if (t > 0.35 && t <= 0.52) lidOpen = 1 - easeOut((t - 0.35) / 0.17)
  else if (t > 0.52) lidOpen = 0
  const shakeX = t > 0.5 && t < 0.57 ? (Math.sin(t * 140) > 0 ? 1 : -1) : 0
  const sealVisible = t >= 0.49
  const locked = opts.unlockMode === 'scheduled' && t >= 0.53

  // Act 1: 信笺与照片缓缓落入敞开的崭新铁盒
  const dropP = easeInOut(t / 0.34)
  const itemY = 20 + dropP * 38
  const itemAlpha = t < 0.36 ? 1 : clamp01(1 - (t - 0.36) / 0.08)

  // 沉入土中时使用裁剪区让盒子自然没入地面以下
  ctx.save()
  if (sinkP > 0.01) {
    ctx.beginPath()
    ctx.rect(0, 0, STAGE_W, groundY + 1)
    ctx.clip()
  }
  drawTinBox(ctx, cx, boxY, 'fresh', { lidOpen, locked, sealVisible, shakeX })
  if (itemAlpha > 0.02) {
    drawNoteAndPhoto(ctx, cx, itemY, opts.hasNote || !opts.hasPhoto, opts.hasPhoto, itemAlpha)
  }
  ctx.restore()

  // Act 3: 覆土飞溅土粒 + 生长对应微痕
  if (t > 0.62 && t < 0.88) {
    const clodP = (t - 0.62) / 0.26
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const dx = side * (8 + i * 3) * clodP
      const dy = -Math.sin(clodP * Math.PI) * (9 + (i % 3) * 4)
      px(ctx, cx + dx, groundY - 2 + dy, 3, 2, i % 2 === 0 ? '#744729' : '#4f2e19')
    }
  }
  if (t > 0.76) {
    drawMarker(ctx, cx, groundY + 1, opts.marker, easeOut((t - 0.76) / 0.14))
  }
  if (t > 0.78) {
    drawSparkles(ctx, cx, groundY - 12, (t - 0.78) / 0.22, 8, 38)
  }
}

export function renderUnpackFrame(ctx: CanvasRenderingContext2D, rawT: number, opts: CeremonyFrameOpts): void {
  const t = clamp01(rawT)
  const cx = STAGE_W / 2
  const groundY = 84
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, STAGE_W, STAGE_H)
  drawBackdrop(ctx, STAGE_W, STAGE_H, groundY)

  // Act 1: 树根微痕轻晃 -> 泥土弹开 -> 风化铁盒缓缓升出土面
  if (t < 0.24) {
    const wobble = Math.sin(t * 95) * (t > 0.04 ? 1.2 : 0)
    drawMarker(ctx, cx + wobble, groundY + 1, opts.marker, clamp01(1 - (t - 0.12) / 0.12))
  }
  const riseP = easeOut(clamp01((t - 0.06) / 0.24))
  const boxY = 98 - riseP * 30
  const dustAlpha = t < 0.34 ? 0.85 : clamp01(0.85 * (1 - (t - 0.34) / 0.14))

  // Act 2 -> 3: 启扣弹锁 -> 掀盖生光
  const lockPop = t > 0.4 ? clamp01((t - 0.4) / 0.14) : 0
  const lidOpen = t > 0.5 ? easeOut((t - 0.5) / 0.22) : 0
  const beamP = t > 0.52 ? easeOut((t - 0.52) / 0.26) : 0

  // 暖金像素光柱（在盒体后上方渲染）
  if (beamP > 0.02) {
    ctx.save()
    ctx.globalAlpha = beamP * 0.36
    px(ctx, cx - 18 - beamP * 14, 6, 36 + beamP * 28, groundY - 16, '#fae39c')
    ctx.globalAlpha = beamP * 0.5
    px(ctx, cx - 10 - beamP * 6, 12, 20 + beamP * 12, groundY - 22, '#fff5d4')
    ctx.restore()
  }

  ctx.save()
  if (riseP < 0.99) {
    ctx.beginPath()
    ctx.rect(0, 0, STAGE_W, groundY + 1)
    ctx.clip()
  }
  drawTinBox(ctx, cx, boxY, opts.patina, {
    lidOpen,
    locked: opts.unlockMode === 'scheduled' && lockPop < 0.95,
    sealVisible: lockPop < 0.35 && opts.unlockMode !== 'scheduled',
    lockPop,
    dustAlpha,
    glow: beamP,
  })
  ctx.restore()

  // 出土飞土粒与微风拂尘像素线
  if (t > 0.08 && t < 0.28) {
    const p = (t - 0.08) / 0.2
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1
      px(ctx, cx + side * (10 + i * 3) * p, groundY - 3 - Math.sin(p * Math.PI) * 11, 3, 2, '#6f4528')
    }
  }
  if (t > 0.31 && t < 0.46) {
    const bp = (t - 0.31) / 0.15
    const bx = cx - 34 + bp * 68
    px(ctx, bx, boxY - 12, 12, 1, '#f7e9c4')
    px(ctx, bx - 6, boxY - 8, 9, 1, '#d8c39b')
  }

  // Act 3 -> 4: 信笺与照片伴随星尘缓缓浮起
  if (t > 0.56) {
    const floatP = easeOut((t - 0.56) / 0.28)
    const bob = Math.sin(t * 14) * 1.2
    const itemY = 58 - floatP * 30 + bob
    drawNoteAndPhoto(ctx, cx, itemY, opts.hasNote || !opts.hasPhoto, opts.hasPhoto, floatP)
    drawSparkles(ctx, cx, boxY - 8, (t - 0.56) / 0.44, 10, 48)
  }
}
