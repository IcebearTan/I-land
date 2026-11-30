import type Phaser from 'phaser'
import type { CharacterId } from '../../characters'
import { hash2, lerpRGB, type RGB } from '../art'
import {
  celestialAt,
  mixHex,
  seasideMoodAt,
  toHex,
  type SeasideMood,
} from './seasidePalette'

export interface SeasideBackdropLayout {
  horizon: number
  shore: number
  seatY: number
  center: number
  seats: readonly [number, number]
}

export interface SeasideBackdropOccupant {
  character: CharacterId
  seat: 0 | 1
  pose: 'arriving' | 'seated' | 'standing' | 'leaning'
}

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const

function bayerAt(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16
}

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale
  const sy = y / scale
  const ix = Math.floor(sx)
  const iy = Math.floor(sy)
  const fx = sx - ix
  const fy = sy - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix + seed * 17, iy + seed * 31)
  const b = hash2(ix + 1 + seed * 17, iy + seed * 31)
  const c = hash2(ix + seed * 17, iy + 1 + seed * 31)
  const d = hash2(ix + 1 + seed * 17, iy + 1 + seed * 31)
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy
}

/** 统一海岸波浪曲线函数（供底图湿沙带与 60fps 潮涨潮落动效完全对齐）。 */
export function seasideShoreEdge(width: number, shore: number, x: number): number {
  return shore + Math.round(4 * Math.sin((x / Math.max(1, width)) * Math.PI) + 2 * Math.sin(x / 52))
}

function drawHeadlandsAndLighthouse(
  ctx: CanvasRenderingContext2D,
  width: number,
  horizon: number,
  m: SeasideMood,
  lighthouseHex: string,
): void {
  const farBack = mixHex(toHex(m.seaFar), toHex(m.skyHorizon), 0.44)
  const farFront = mixHex(toHex(m.seaFar), '#2a334d', 0.34)
  const poly = (pts: ReadonlyArray<readonly [number, number]>, col: string) => {
    ctx.fillStyle = col
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(Math.round(x), Math.round(y)) : ctx.lineTo(Math.round(x), Math.round(y))))
    ctx.closePath()
    ctx.fill()
  }
  poly([[0, horizon - 7], [width * 0.06, horizon - 15], [width * 0.14, horizon - 7], [width * 0.21, horizon + 1], [0, horizon + 1]], farBack)
  poly([[0, horizon - 3], [width * 0.05, horizon - 10], [width * 0.11, horizon - 4], [width * 0.16, horizon + 2], [0, horizon + 2]], farFront)
  poly([[width * 0.79, horizon + 1], [width * 0.88, horizon - 9], [width * 0.95, horizon - 5], [width, horizon - 9], [width, horizon + 1]], farBack)
  poly([[width * 0.84, horizon + 2], [width * 0.92, horizon - 5], [width, horizon - 2], [width, horizon + 2]], farFront)

  const towerX = Math.round(width * 0.94)
  const towerBody = mixHex(farFront, '#f5eee2', 0.44)
  ctx.fillStyle = towerBody
  ctx.fillRect(towerX, horizon - 17, 4, 13)
  ctx.fillStyle = mixHex(farFront, '#c95c5c', 0.52)
  ctx.fillRect(towerX, horizon - 12, 4, 2)
  ctx.fillStyle = farFront
  ctx.fillRect(towerX - 1, horizon - 19, 6, 2)
  ctx.fillRect(towerX, horizon - 20, 4, 1)
  ctx.fillStyle = m.night > 0.15 || m.dusk > 0.3 ? lighthouseHex : '#fff8e8'
  ctx.fillRect(towerX + 1, horizon - 17, 2, 2)
}

/** 逐像素 4×4 Bayer 像素编织烘焙海边底图（天空 + 远海 + 湿沙潮带 + 有机沙丘 + 远山灯塔 + 真实脚印）。 */
export function paintSeasideBackdrop(
  scene: Phaser.Scene,
  backdropKey: string,
  width: number,
  height: number,
  hour: number,
  motion: number,
  layout: SeasideBackdropLayout,
  occupants: readonly SeasideBackdropOccupant[],
  lighthouseHex: string,
): void {
  const tex = scene.textures.get(backdropKey) as Phaser.Textures.CanvasTexture | undefined
  if (!tex || typeof tex.getContext !== 'function') return
  const ctx = tex.getContext()
  const m = seasideMoodAt(hour)
  const { horizon, shore, seatY, center, seats } = layout
  const waterH = Math.max(1, shore - horizon)

  const skyStops: readonly RGB[] = [
    m.skyTop,
    lerpRGB(m.skyTop, m.skyMid, 0.35),
    lerpRGB(m.skyTop, m.skyMid, 0.72),
    m.skyMid,
    lerpRGB(m.skyMid, m.skyHorizon, 0.40),
    lerpRGB(m.skyMid, m.skyHorizon, 0.75),
    m.skyHorizon,
  ]
  const seaStops: readonly RGB[] = [
    lerpRGB(m.seaFar, m.skyHorizon, 0.25),
    m.seaFar,
    lerpRGB(m.seaFar, m.seaMid, 0.55),
    m.seaMid,
    lerpRGB(m.seaMid, m.seaNear, 0.55),
    m.seaNear,
  ]
  const sandHi = lerpRGB(m.sand, [255, 248, 232], 0.32 * (1 - m.night * 0.6))
  const sandMid = m.sand
  const sandShade = lerpRGB(m.sand, m.shade, 0.34)
  const sandDeep = lerpRGB(m.sand, m.shade, 0.52)
  const wetMid = lerpRGB(m.sand, m.wetSand, 0.55)
  const wetDeep = m.wetSand
  const horizonEdge = lerpRGB(m.skyHorizon, m.seaFar, 0.45)
  const shoreFoam = lerpRGB(m.foam, m.seaNear, 0.26)
  const dryFoam = lerpRGB(sandMid, m.foam, 0.30)

  const img = ctx.createImageData(width, height)
  const data = img.data
  const edges = new Int16Array(width)
  for (let x = 0; x < width; x++) edges[x] = seasideShoreEdge(width, shore, x)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const bv = bayerAt(x, y)
      let rgb: RGB
      if (y < horizon) {
        const t = y / Math.max(1, horizon - 1)
        const idxF = t * (skyStops.length - 1)
        const i0 = Math.min(skyStops.length - 2, Math.floor(idxF))
        rgb = bv < idxF - i0 ? skyStops[i0 + 1] : skyStops[i0]
      } else {
        const edge = edges[x]
        if (y < edge) {
          if (y === horizon) {
            rgb = horizonEdge
          } else if (y === edge - 1) {
            rgb = shoreFoam
          } else {
            const wave = (smoothNoise(x * 0.6, y * 1.9, 10, 5) - 0.5) * 1.6
            const t = Math.max(0, Math.min(1, (y - horizon + wave) / waterH))
            const idxF = t * (seaStops.length - 1)
            const i0 = Math.min(seaStops.length - 2, Math.floor(idxF))
            rgb = bv < idxF - i0 ? seaStops[i0 + 1] : seaStops[i0]
          }
        } else {
          const dy = y - edge
          const n1 = smoothNoise(x, y, 22, 11)
          const n2 = smoothNoise(x, y, 7.5, 23)
          const tone = n1 * 0.6 + n2 * 0.4
          if (dy < 3) {
            rgb = bv < 1 - dy / 4 ? wetDeep : wetMid
          } else if (dy < 9) {
            rgb = bv < (dy - 3) / 6 ? sandMid : wetMid
          } else if (dy === 9 && x % 15 < 6) {
            rgb = dryFoam
          } else {
            const cornerD = Math.min(
              Math.hypot(x / 84, (height - y) / 42),
              Math.hypot((width - x) / 84, (height - y) / 42),
            )
            const eff = tone - Math.max(0, 1 - cornerD) * 0.48
            if (eff > 0.66 + (bv - 0.5) * 0.14) rgb = sandHi
            else if (eff > 0.34 + (bv - 0.5) * 0.14) rgb = sandMid
            else if (eff > 0.08 + (bv - 0.5) * 0.14) rgb = sandShade
            else rgb = sandDeep
          }
        }
      }
      const pIdx = (y * width + x) * 4
      data[pIdx] = Math.round(rgb[0])
      data[pIdx + 1] = Math.round(rgb[1])
      data[pIdx + 2] = Math.round(rgb[2])
      data[pIdx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  // Quiet background night stars & heart constellation
  if (m.night > 0.35) {
    const fade = (m.night - 0.35) / 0.65
    for (let i = 0; i < Math.round(width / 7); i++) {
      const sx = Math.floor(hash2(i, 149) * width)
      const sy = 6 + Math.floor(hash2(i, 157) * Math.max(8, horizon - 22))
      const starCol = i % 9 === 0 ? '#ffe7c4' : i % 7 === 0 ? '#d8e8ff' : '#f8f2e6'
      ctx.fillStyle = mixHex(toHex(m.skyTop), starCol, (0.4 + hash2(i, 163) * 0.5) * fade)
      ctx.fillRect(sx, sy, 1, 1)
    }
    const hx = Math.round(width * 0.72)
    const hy = Math.round(horizon * 0.48)
    ctx.fillStyle = mixHex(toHex(m.skyMid), '#f6c9d4', 0.85 * fade)
    for (const [dx, dy] of [[-5, -2], [-2, -4], [1, -2], [4, -4], [7, -2], [5, 2], [1, 6], [-3, 2]]) {
      ctx.fillRect(hx + dx, hy + dy, 1, 1)
    }
  }

  // Sun / Moon sea reflection shimmer path
  const body = celestialAt(width, horizon, hour)
  if (body.visible) {
    for (let y = horizon + 3; y < shore - 3; y += 3) {
      const t = (y - horizon) / waterH
      const spread = 4 + t * 22
      const rx = body.x + (center - body.x) * t * 0.16 + Math.sin(y * 0.65 + motion / 1800) * spread * 0.12
      const len = Math.max(2, Math.round(spread * (0.65 + hash2(y, 213) * 0.7)))
      const x0 = Math.round(rx - len / 2)
      const base = toHex(lerpRGB(m.seaFar, m.seaNear, t))
      ctx.fillStyle = mixHex(base, body.lightHex, (body.isSun ? 0.42 + m.warmth * 0.25 : 0.4) * (1 - t * 0.4))
      ctx.fillRect(x0, y, len, 1)
    }
  }

  drawHeadlandsAndLighthouse(ctx, width, horizon, m, lighthouseHex)

  // Soft elliptical sand shadow under the oak viewing deck
  ctx.fillStyle = toHex(sandDeep)
  ctx.beginPath()
  ctx.ellipse(center, seatY + 15, 58, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  // Authentic footprints in dry sand for each seated/present islander
  const fpCol = toHex(lerpRGB(m.sand, m.shade, 0.44))
  ctx.fillStyle = fpCol
  for (const { character, seat } of occupants) {
    const outward = seat === 0 ? -1 : 1
    for (let i = 0; i < 4; i++) {
      const fx = seats[seat] + outward * (8 + i * 4)
      const fy = seatY + 21 + i * 9
      ctx.fillRect(fx, fy, character === 'bear' ? 3 : 2, 2)
      ctx.fillRect(fx + outward * 5, fy + 4, 2, 2)
    }
  }

  tex.refresh()
}
