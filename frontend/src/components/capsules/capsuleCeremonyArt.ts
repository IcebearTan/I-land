import type {
  CapsuleMarkerStyle,
  CapsulePatinaStage,
  CapsuleUnlockMode,
} from '../../capsules/types'
import type { Phase } from '../../game/EventBus'
import {
  getCeremonyImage,
  getTintedCeremonyLayer,
  type CeremonyAssetKey,
} from './ceremonyAssets'
import {
  drawDynamicSky,
  drawFireflies,
  drawPixelItemRadiance,
  drawPixelStarGlints,
  drawSoilClods,
  px,
} from './ceremonySkyFx'

export const STAGE_W = 320
export const STAGE_H = 180
export const PREVIEW_W = 144
export const PREVIEW_H = 92

export const PATINA_COPY: Record<CapsulePatinaStage, { badge: string; desc: string }> = {
  fresh: {
    badge: '崭新黄铜盒',
    desc: '盒身崭新温润，像是没多久前才悄悄埋下的。',
  },
  settled: {
    badge: '微旧包浆盒',
    desc: '盒身染了些微泥土与古铜包浆，已经在树根下静静待了一阵子。',
  },
  weathered: {
    badge: '苔痕风化盒',
    desc: '盒盖边缘生出了淡淡苔痕与铜绿，还沾着一片干枯秋叶，藏着一段沉淀许久的心意。',
  },
  aged: {
    badge: '岁月古匣',
    desc: '盒身绕着细碎青苔与岁月风霜，盒角悄然开出一朵小花，是一份跨越季节的漫长等待。',
  },
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3
const easeInOut = (t: number) => {
  const x = clamp01(t)
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2
}

function drawBoxWithShadow(
  ctx: CanvasRenderingContext2D,
  key: CeremonyAssetKey,
  cx: number,
  bottomY: number,
  opts: { shakeX?: number; bounceY?: number; shadowAlpha?: number } = {},
): void {
  const im = getCeremonyImage(key)
  if (!im) return
  const sx = Math.round(cx - im.naturalWidth / 2 + (opts.shakeX ?? 0))
  const sy = Math.round(bottomY - im.naturalHeight + (opts.bounceY ?? 0))
  const sa = opts.shadowAlpha ?? 0
  if (sa > 0.02) {
    ctx.save()
    ctx.globalAlpha = sa
    px(ctx, cx - 26, bottomY - 6, 52, 5, '#25170e')
    px(ctx, cx - 20, bottomY - 4, 40, 4, '#1b1009')
    ctx.restore()
  }
  ctx.drawImage(im, sx, sy)
}

function drawKeepsakeProps(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hasNote: boolean,
  hasPhoto: boolean,
  alpha: number,
  sway = 0,
): void {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha = clamp01(alpha)
  const both = hasNote && hasPhoto
  const letterIm = getCeremonyImage('prop-letter')
  const photoIm = getCeremonyImage('prop-photo')
  if (hasNote && letterIm) {
    const x = Math.round(cx - (both ? 31 : letterIm.naturalWidth / 2) + sway)
    const y = Math.round(cy - letterIm.naturalHeight / 2 + Math.sin(sway * 0.5) * 1.2)
    ctx.drawImage(letterIm, x, y)
  }
  if (hasPhoto && photoIm) {
    const x = Math.round(cx + (both ? 3 : -photoIm.naturalWidth / 2) - sway * 0.7)
    const y = Math.round(cy - photoIm.naturalHeight / 2 - 2)
    ctx.drawImage(photoIm, x, y)
  }
  ctx.restore()
}

function drawFallbackGround(ctx: CanvasRenderingContext2D, w: number, h: number, groundY: number): void {
  px(ctx, 0, groundY - 4, w, 6, '#5c8142')
  px(ctx, 0, groundY + 2, w, h - groundY - 2, '#4a2e1b')
}

export function drawCapsuleBoxPreview(
  ctx: CanvasRenderingContext2D,
  patina: CapsulePatinaStage,
  locked: boolean,
  marker: CapsuleMarkerStyle,
  phase: Phase = 'day',
): void {
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H)
  drawDynamicSky(ctx, PREVIEW_W, 68, phase, 0.8)

  const rootsMid = getTintedCeremonyLayer('ceremony-roots-mid', phase)
  const soilFront = getTintedCeremonyLayer('ceremony-soil-front', phase)
  const cropX = Math.round((STAGE_W - PREVIEW_W) / 2)
  const cropY = 62

  if (rootsMid) {
    ctx.drawImage(rootsMid, cropX, cropY, PREVIEW_W, PREVIEW_H, 0, 0, PREVIEW_W, PREVIEW_H)
  } else {
    drawFallbackGround(ctx, PREVIEW_W, PREVIEW_H, 68)
  }

  const boxKey = `box-${patina}-closed` as CeremonyAssetKey
  drawBoxWithShadow(ctx, boxKey, PREVIEW_W / 2 - 4, 72, { shadowAlpha: 0.4 })
  if (locked) {
    const lockIm = getCeremonyImage('prop-padlock')
    if (lockIm) ctx.drawImage(lockIm, Math.round(PREVIEW_W / 2 - 6), 38)
  }

  if (soilFront) {
    ctx.drawImage(soilFront, cropX, cropY, PREVIEW_W, PREVIEW_H, 0, 0, PREVIEW_W, PREVIEW_H)
  }

  const markerIm = getCeremonyImage(`marker-${marker}` as CeremonyAssetKey)
  if (markerIm) {
    ctx.drawImage(
      markerIm,
      Math.round(PREVIEW_W - markerIm.naturalWidth - 8),
      Math.round(70 - markerIm.naturalHeight),
    )
  }

  if (patina === 'aged') {
    drawPixelStarGlints(ctx, PREVIEW_W / 2 - 4, 42, 0.35, 5, 30, 22)
  }
}

export interface CeremonyFrameOpts {
  patina: CapsulePatinaStage
  marker: CapsuleMarkerStyle
  unlockMode: CapsuleUnlockMode
  hasNote: boolean
  hasPhoto: boolean
  phase: Phase
}

export function renderPackFrame(
  ctx: CanvasRenderingContext2D,
  rawT: number,
  opts: CeremonyFrameOpts,
  animSec = 0,
): void {
  const t = clamp01(rawT)
  const cx = STAGE_W / 2
  const groundY = 128
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, STAGE_W, STAGE_H)

  drawDynamicSky(ctx, STAGE_W, groundY, opts.phase, animSec)
  const rootsMid = getTintedCeremonyLayer('ceremony-roots-mid', opts.phase)
  if (rootsMid) ctx.drawImage(rootsMid, 0, 0)
  else drawFallbackGround(ctx, STAGE_W, STAGE_H, groundY)

  const sinkP = t > 0.56 ? easeInOut((t - 0.56) / 0.29) : 0
  const pitAlpha = t > 0.53 && t < 0.9 ? Math.sin(clamp01((t - 0.53) / 0.37) * Math.PI) : 0
  if (pitAlpha > 0.04) {
    ctx.save()
    ctx.globalAlpha = pitAlpha * 0.9
    px(ctx, cx - 38, groundY - 4, 76, 8, '#28170d')
    px(ctx, cx - 32, groundY - 6, 64, 4, '#3a2214')
    ctx.restore()
  }

  const isClosed = t >= 0.39
  const boxKey: CeremonyAssetKey = isClosed ? 'box-fresh-closed' : 'box-fresh-open'
  const bounceY = t > 0.39 && t < 0.48 ? Math.round(Math.sin(((t - 0.39) / 0.09) * Math.PI) * 2.2) : 0
  const shakeX = t > 0.47 && t < 0.54 ? (Math.sin(t * 150) > 0 ? 1 : -1) : 0
  const boxBottomY = 132 + sinkP * 56
  drawBoxWithShadow(ctx, boxKey, cx, boxBottomY, {
    bounceY,
    shakeX,
    shadowAlpha: clamp01(1 - sinkP * 1.4) * 0.42,
  })

  if (t < 0.4) {
    const dropP = easeInOut(t / 0.35)
    const itemAlpha = t < 0.33 ? 1 : clamp01(1 - (t - 0.33) / 0.07)
    drawKeepsakeProps(
      ctx,
      cx,
      44 + dropP * 54,
      opts.hasNote || !opts.hasPhoto,
      opts.hasPhoto,
      itemAlpha,
      Math.sin(t * 10) * 1.5,
    )
  }

  if (t >= 0.44 && t < 0.57 && opts.unlockMode !== 'scheduled') {
    drawPixelStarGlints(ctx, cx + 4, boxBottomY - 22, (t - 0.44) / 0.13, 4, 14, 10)
  }

  if (opts.unlockMode === 'scheduled' && t >= 0.44) {
    const lockIm = getCeremonyImage('prop-padlock')
    if (lockIm) {
      const lockDrop = easeOut(clamp01((t - 0.44) / 0.1))
      const lx = Math.round(cx - 2 + shakeX)
      const ly = Math.round(boxBottomY - 34 - (1 - lockDrop) * 20)
      ctx.drawImage(lockIm, lx, ly)
      if (t > 0.51 && t < 0.6) {
        drawPixelStarGlints(ctx, lx + 9, ly + 10, (t - 0.51) / 0.09, 5, 16, 12)
      }
    }
  }

  const soilFront = getTintedCeremonyLayer('ceremony-soil-front', opts.phase)
  if (soilFront) ctx.drawImage(soilFront, 0, 0)

  if (t > 0.6 && t < 0.87) {
    drawSoilClods(ctx, cx, groundY, (t - 0.6) / 0.27)
  }

  if (t > 0.77) {
    const mp = easeOut((t - 0.77) / 0.14)
    const mIm = getCeremonyImage(`marker-${opts.marker}` as CeremonyAssetKey)
    if (mIm) {
      ctx.save()
      ctx.globalAlpha = clamp01(mp)
      ctx.drawImage(
        mIm,
        Math.round(cx - mIm.naturalWidth / 2),
        Math.round(groundY - mIm.naturalHeight + 3 + (1 - mp) * 5),
      )
      ctx.restore()
    }
    drawPixelStarGlints(ctx, cx, groundY - 14, (t - 0.77) / 0.23, 8, 42, 34)
  }

  drawFireflies(ctx, opts.phase, animSec)
}

export function renderUnpackFrame(
  ctx: CanvasRenderingContext2D,
  rawT: number,
  opts: CeremonyFrameOpts,
  animSec = 0,
): void {
  const t = clamp01(rawT)
  const cx = STAGE_W / 2
  const groundY = 128
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, STAGE_W, STAGE_H)

  drawDynamicSky(ctx, STAGE_W, groundY, opts.phase, animSec)
  const rootsMid = getTintedCeremonyLayer('ceremony-roots-mid', opts.phase)
  if (rootsMid) ctx.drawImage(rootsMid, 0, 0)
  else drawFallbackGround(ctx, STAGE_W, STAGE_H, groundY)

  const glowP = t > 0.47 ? easeOut((t - 0.47) / 0.24) : 0
  const floatP = t > 0.54 ? easeOut((t - 0.54) / 0.26) : 0
  if (glowP > 0.02) {
    drawPixelItemRadiance(ctx, STAGE_W, cx, Math.round(92 - floatP * 28), glowP, animSec)
  }

  const riseP = easeOut(clamp01((t - 0.06) / 0.24))
  const boxBottomY = 186 - riseP * 54
  const isOpen = t >= 0.49
  const boxKey = `box-${opts.patina}-${isOpen ? 'open' : 'closed'}` as CeremonyAssetKey
  const bounceY = t > 0.49 && t < 0.58 ? -Math.round(Math.sin(((t - 0.49) / 0.09) * Math.PI) * 2) : 0
  drawBoxWithShadow(ctx, boxKey, cx, boxBottomY, { bounceY, shadowAlpha: riseP * 0.42 })

  if (isOpen && glowP > 0.08) {
    ctx.save()
    for (let i = 0; i < 6; i++) {
      const mp = (animSec * 0.55 + i * 0.17) % 1
      const mx = Math.round(cx - 12 + ((i * 11) % 24) + Math.sin(animSec * 2 + i) * 3)
      const my = Math.round(boxBottomY - 26 - mp * 34)
      ctx.globalAlpha = glowP * Math.sin(mp * Math.PI) * 0.8
      px(ctx, mx, my, 1, 1, i % 2 === 0 ? '#fff9dc' : '#f4cf7a')
    }
    ctx.restore()
  }

  if (opts.unlockMode === 'scheduled' && t > 0.16 && t < 0.56) {
    const lockIm = getCeremonyImage('prop-padlock')
    if (lockIm) {
      const pop = t > 0.38 ? clamp01((t - 0.38) / 0.18) : 0
      ctx.save()
      ctx.globalAlpha = clamp01(1 - pop * 1.1)
      ctx.drawImage(
        lockIm,
        Math.round(cx - 2 + pop * 18),
        Math.round(boxBottomY - 34 - pop * 14 + pop * pop * 22),
      )
      ctx.restore()
    }
  }

  const soilFront = getTintedCeremonyLayer('ceremony-soil-front', opts.phase)
  if (soilFront) ctx.drawImage(soilFront, 0, 0)

  if (t < 0.22) {
    const mIm = getCeremonyImage(`marker-${opts.marker}` as CeremonyAssetKey)
    if (mIm) {
      const wobble = t > 0.03 ? Math.sin(t * 95) * 1.5 : 0
      const mAlpha = t < 0.12 ? 1 : clamp01(1 - (t - 0.12) / 0.1)
      ctx.save()
      ctx.globalAlpha = mAlpha
      ctx.drawImage(
        mIm,
        Math.round(cx - mIm.naturalWidth / 2 + wobble),
        Math.round(groundY - mIm.naturalHeight + 3),
      )
      ctx.restore()
    }
  }

  if (t > 0.08 && t < 0.28) {
    drawSoilClods(ctx, cx, groundY, (t - 0.08) / 0.2)
  }

  if (t > 0.28 && t < 0.44) {
    const bp = (t - 0.28) / 0.16
    ctx.save()
    ctx.globalAlpha = Math.sin(bp * Math.PI) * 0.75
    const bx = cx - 44 + bp * 88
    px(ctx, bx, boxBottomY - 40, 16, 1, '#f7e9c4')
    px(ctx, bx - 10, boxBottomY - 34, 12, 1, '#dfd0ab')
    px(ctx, bx - 4, boxBottomY - 26, 8, 1, '#c8b48a')
    ctx.restore()
  }

  if (t > 0.54) {
    const bob = Math.sin(animSec * 3.8) * 1.6
    drawKeepsakeProps(
      ctx,
      cx,
      98 - floatP * 36 + bob,
      opts.hasNote || !opts.hasPhoto,
      opts.hasPhoto,
      floatP,
      Math.sin(animSec * 2) * 1,
    )
    drawPixelStarGlints(ctx, cx, 92, (t - 0.54) / 0.46, 12, 54, 48)
  }

  drawFireflies(ctx, opts.phase, animSec)
}
