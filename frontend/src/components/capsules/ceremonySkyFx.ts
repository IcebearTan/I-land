import type { Phase } from '../../game/EventBus'

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const

interface PhaseSkyStyle {
  sky: readonly [string, string, string, string]
  hillsFar: string
  hillsNear: string
  rayColor: string
  stars: number
  fireflies: number
  sunY: number
  moon: boolean
}

const PHASE_SKIES: Record<Phase, PhaseSkyStyle> = {
  dawn: {
    sky: ['#5c6896', '#9a84a8', '#d2a2a8', '#f0cf9e'],
    hillsFar: '#6b6782',
    hillsNear: '#4d5d56',
    rayColor: 'rgba(255, 224, 168, 0.14)',
    stars: 0.15,
    fireflies: 0.25,
    sunY: 66,
    moon: false,
  },
  day: {
    sky: ['#5fa1cf', '#89c0dd', '#bddce3', '#e8ead8'],
    hillsFar: '#6d9478',
    hillsNear: '#4e7850',
    rayColor: 'rgba(255, 246, 208, 0.13)',
    stars: 0,
    fireflies: 0,
    sunY: 28,
    moon: false,
  },
  dusk: {
    sky: ['#44446e', '#845976', '#c67d6a', '#e8b67b'],
    hillsFar: '#594a5e',
    hillsNear: '#414042',
    rayColor: 'rgba(252, 198, 128, 0.16)',
    stars: 0.3,
    fireflies: 0.55,
    sunY: 78,
    moon: false,
  },
  night: {
    sky: ['#161c36', '#212d50', '#314268', '#46587c'],
    hillsFar: '#212f46',
    hillsNear: '#192634',
    rayColor: 'rgba(182, 210, 244, 0.07)',
    stars: 1,
    fireflies: 1,
    sunY: 36,
    moon: true,
  },
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

/** 16-bit 4×4 Bayer 有序抖动昼夜天空 + 远山森林剪影 + 日月星辰 + 树冠光柱。 */
export function drawDynamicSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  skyH: number,
  phase: Phase,
  animSec: number,
): void {
  const ph = PHASE_SKIES[phase]
  const bands = ph.sky
  for (let y = 0; y < skyH; y++) {
    const u = (y / skyH) * (bands.length - 1)
    const idx = Math.min(bands.length - 2, Math.floor(u))
    const frac = u - idx
    const c0 = bands[idx]
    const c1 = bands[idx + 1]
    if (frac < 0.06) {
      px(ctx, 0, y, w, 1, c0)
    } else if (frac > 0.94) {
      px(ctx, 0, y, w, 1, c1)
    } else {
      px(ctx, 0, y, w, 1, c0)
      ctx.fillStyle = c1
      const row = BAYER4[y & 3]
      for (let x = 0; x < w; x++) {
        if (frac * 16 > row[x & 3]) ctx.fillRect(x, y, 1, 1)
      }
    }
  }

  if (ph.stars > 0) {
    const stars = [
      [94, 18], [116, 30], [138, 14], [156, 26], [174, 16], [198, 22], [218, 34],
      [106, 46], [148, 42], [186, 44], [212, 18], [128, 56], [168, 52],
    ] as const
    stars.forEach(([sx, sy], i) => {
      if (sx >= w || sy >= skyH) return
      const tw = 0.45 + 0.55 * Math.sin(animSec * 2.4 + i * 1.7)
      ctx.save()
      ctx.globalAlpha = ph.stars * tw
      px(ctx, sx, sy, 1, 1, i % 3 === 0 ? '#fff4cc' : '#dce8ff')
      if (tw > 0.85 && i % 4 === 0) {
        px(ctx, sx - 1, sy, 3, 1, 'rgba(255,244,204,0.45)')
        px(ctx, sx, sy - 1, 1, 3, 'rgba(255,244,204,0.45)')
      }
      ctx.restore()
    })
  }

  if (ph.moon) {
    ctx.save()
    ctx.globalAlpha = 0.22
    px(ctx, 189, 23, 16, 16, '#c8daf4')
    ctx.globalAlpha = 0.95
    px(ctx, 193, 26, 8, 10, '#f4ebd0')
    px(ctx, 192, 28, 10, 6, '#f4ebd0')
    px(ctx, 196, 27, 6, 8, ph.sky[1])
    ctx.restore()
  } else if (phase === 'dawn' || phase === 'dusk') {
    ctx.save()
    ctx.globalAlpha = 0.28
    px(ctx, w / 2 - 14, ph.sunY - 6, 28, 20, '#fae0a8')
    ctx.globalAlpha = 0.72
    px(ctx, w / 2 - 8, ph.sunY - 2, 16, 12, '#fff0c4')
    ctx.restore()
  } else {
    const drift = (animSec * 3) % 160
    ctx.save()
    ctx.globalAlpha = 0.65
    px(ctx, 82 + drift * 0.4, 28, 30, 5, '#f6f3e4')
    px(ctx, 86 + drift * 0.4, 25, 22, 4, '#fffaf0')
    px(ctx, 182 - drift * 0.25, 42, 24, 5, '#f6f3e4')
    px(ctx, 186 - drift * 0.25, 39, 16, 4, '#fffaf0')
    ctx.restore()
  }

  for (let x = 44; x < w - 44; x += 2) {
    const hFar = 28 + Math.round(Math.sin(x * 0.032) * 8 + Math.cos(x * 0.075) * 4)
    px(ctx, x, skyH - 10 - hFar, 2, hFar + 12, ph.hillsFar)
    const hNear = 18 + Math.round(Math.sin(x * 0.055 + 1.2) * 6 + Math.cos(x * 0.11) * 3)
    px(ctx, x, skyH - 6 - hNear, 2, hNear + 10, ph.hillsNear)
  }

  ctx.save()
  ctx.fillStyle = ph.rayColor
  for (let i = 0; i < 3; i++) {
    const bx = 98 + i * 38 + Math.sin(animSec * 0.6 + i) * 3
    for (let y = 10; y < skyH - 6; y += 2) {
      ctx.fillRect(Math.round(bx + (y - 10) * 0.28), y, 10 + i * 2, 2)
    }
  }
  ctx.restore()
}

export function drawFireflies(ctx: CanvasRenderingContext2D, phase: Phase, animSec: number): void {
  const fAlpha = PHASE_SKIES[phase].fireflies
  if (fAlpha <= 0.02) return
  for (let i = 0; i < 7; i++) {
    const fx = 66 + ((i * 37) % 188) + Math.sin(animSec * 0.9 + i * 1.4) * 10
    const fy = 62 + ((i * 23) % 52) + Math.cos(animSec * 1.2 + i * 2.1) * 6
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(animSec * 3.2 + i * 2.3))
    ctx.save()
    ctx.globalAlpha = fAlpha * pulse * 0.32
    px(ctx, fx - 1, fy - 1, 4, 4, '#f6d878')
    ctx.globalAlpha = fAlpha * pulse
    px(ctx, fx, fy, 2, 2, '#fff2b0')
    ctx.restore()
  }
}

/** 经典 16-bit 像素 RPG 物品发光：真 1px Bayer 有序抖动径向光环 + 12 束旋转像素放射光芒。 */
export function drawPixelItemRadiance(
  ctx: CanvasRenderingContext2D,
  w: number,
  cx: number,
  cy: number,
  intensity: number,
  animSec: number,
  clipBottomY = 126,
): void {
  if (intensity <= 0.02) return
  const I = clamp01(intensity)
  const maxR = Math.round(28 + I * 34)
  const x0 = Math.max(0, Math.floor(cx - maxR))
  const x1 = Math.min(w - 1, Math.ceil(cx + maxR))
  const y0 = Math.max(0, Math.floor(cy - maxR))
  const y1 = Math.min(clipBottomY, Math.ceil(cy + maxR))
  const pulse = 0.92 + 0.08 * Math.sin(animSec * 5.2)

  ctx.save()
  for (let y = y0; y <= y1; y++) {
    const row = BAYER4[y & 3]
    const dy = (y - cy) * 1.08
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (dist > maxR) continue
      const norm = 1 - dist / maxR
      const falloff = norm * norm * I * pulse
      const thresh = (row[x & 3] + 0.5) / 16
      if (falloff > thresh * 0.92) {
        ctx.fillStyle =
          falloff > 0.58
            ? 'rgba(255, 248, 214, 0.52)'
            : falloff > 0.3
              ? 'rgba(248, 222, 146, 0.36)'
              : 'rgba(234, 188, 102, 0.22)'
        ctx.fillRect(x, y, 1, 1)
      }
    }
  }

  const rayCount = 12
  const rot = animSec * 0.28
  for (let i = 0; i < rayCount; i++) {
    const angle = rot + (i / rayCount) * Math.PI * 2
    const isMajor = i % 2 === 0
    const rayLen = (isMajor ? 46 : 30) * I * (0.92 + 0.08 * Math.sin(animSec * 3.6 + i))
    for (let r = 6; r < rayLen; r += 1) {
      const rx = Math.round(cx + Math.cos(angle) * r)
      const ry = Math.round(cy + Math.sin(angle) * r)
      if (ry > clipBottomY - 1 || ry < 0 || rx < 0 || rx >= w) continue
      const fade = (1 - r / rayLen) ** 1.3 * I
      ctx.globalAlpha = fade * (isMajor ? 0.55 : 0.32)
      ctx.fillStyle = r < rayLen * 0.4 ? '#fff9de' : '#f4d282'
      ctx.fillRect(rx, ry, 1, 1)
    }
  }
  ctx.restore()
}

export function drawPixelStarGlints(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  phase: number,
  count: number,
  spreadX: number,
  spreadY: number,
): void {
  for (let i = 0; i < count; i++) {
    const seed = i * 2.17
    const p = (phase + i * 0.19) % 1
    const sx = Math.round(cx + Math.sin(seed * 2.9) * spreadX * (0.35 + p * 0.65))
    const sy = Math.round(cy - p * spreadY + Math.cos(seed * 1.9) * 8)
    const life = Math.sin(p * Math.PI)
    if (life <= 0.12) continue
    ctx.save()
    ctx.globalAlpha = clamp01(life)
    const core = i % 2 === 0 ? '#fff9dc' : '#fae29c'
    const rim = '#e8b85c'
    if (life > 0.72) {
      px(ctx, sx, sy, 1, 1, '#ffffff')
      px(ctx, sx - 1, sy, 3, 1, core)
      px(ctx, sx, sy - 1, 1, 3, core)
      px(ctx, sx - 2, sy, 1, 1, rim)
      px(ctx, sx + 2, sy, 1, 1, rim)
      px(ctx, sx, sy - 2, 1, 1, rim)
      px(ctx, sx, sy + 2, 1, 1, rim)
    } else if (life > 0.38) {
      px(ctx, sx - 1, sy, 3, 1, core)
      px(ctx, sx, sy - 1, 1, 3, core)
    } else {
      px(ctx, sx, sy, 2, 2, rim)
    }
    ctx.restore()
  }
}

export function drawSoilClods(ctx: CanvasRenderingContext2D, cx: number, groundY: number, p: number): void {
  const cols = ['#5a3720', '#774c2c', '#3d2415', '#688d42', '#8f603a']
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const dx = side * (12 + i * 5.2) * p
    const dy = -Math.sin(p * Math.PI) * (12 + (i % 4) * 5) + p * p * 5
    px(ctx, cx + dx, groundY - 2 + dy, i % 3 === 0 ? 3 : 2, 2, cols[i % cols.length])
  }
}
