import { hash2 } from '../art'
import { coastRadius, DOCK, HOME, landDistance, TOWER, TREES, WORLD } from './island'

export const ISLAND_PATHS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[320, 384], [320, 303], [285, 272], [266, 245], [266, 226]],
  [[285, 272], [379, 271], [424, 280], [471, 268], [471, 252]],
  [[281, 271], [234, 276], [208, 280]],
  [[373, 271], [385, 313], [422, 341]],
]

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const

function bayerAt(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16
}

/** 平滑大尺度地形噪声（仅用于舒展的阳光草坡与海岸沙洲，不产生细碎脏噪点）。 */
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

export function islandPathDistance(x: number, y: number): number {
  let distance = Infinity
  for (const path of ISLAND_PATHS) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]
      const b = path[i + 1]
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
      distance = Math.min(distance, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t))
    }
  }
  return distance
}

function setPixel(data: Uint8ClampedArray, idx: number, rgb: readonly [number, number, number]): void {
  data[idx] = rgb[0]
  data[idx + 1] = rgb[1]
  data[idx + 2] = rgb[2]
  data[idx + 3] = 255
}

const PAL = {
  seaAbyss: [52, 99, 146] as const,
  seaDeep: [65, 114, 162] as const,
  seaMid: [83, 138, 182] as const,
  seaShoal: [108, 166, 202] as const,
  seaShallow: [136, 192, 218] as const,
  seaRim: [170, 216, 232] as const,
  sandWet: [212, 188, 144] as const,
  sandMid: [236, 213, 166] as const,
  sandWarm: [247, 228, 184] as const,
  sandHi: [253, 241, 208] as const,
  grassRim: [96, 158, 82] as const,
  grassShadow: [98, 158, 84] as const,
  grassShade: [112, 174, 88] as const,
  grassBase: [130, 192, 100] as const,
  grassWarm: [145, 204, 109] as const,
  grassSun: [160, 214, 120] as const,
  pathEdge: [210, 184, 138] as const,
  pathMid: [234, 212, 164] as const,
  pathCenter: [245, 227, 186] as const,
}

function insideGardenRect(x: number, y: number): boolean {
  return x >= 118 && x <= 214 && y >= 238 && y <= 316
}

function insideCourtyard(x: number, y: number): boolean {
  return x >= 214 && x <= 324 && y >= 224 && y <= 262
}

function insidePicnic(x: number, y: number): boolean {
  return x >= 348 && x <= 406 && y >= 290 && y <= 332
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

function drawWildflower(ctx: CanvasRenderingContext2D, x: number, y: number, petal: string, core: string): void {
  px(ctx, x, y + 1, 1, 3, '#4c8248')
  px(ctx, x - 2, y + 2, 2, 1, '#68a454')
  px(ctx, x + 1, y + 3, 2, 1, '#68a454')
  px(ctx, x - 1, y - 1, 3, 3, petal)
  px(ctx, x - 2, y, 5, 1, petal)
  px(ctx, x, y, 1, 1, core)
}

function drawGrassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, sunny: boolean): void {
  const shade = sunny ? '#68a354' : '#58924d'
  const mid = sunny ? '#96cc6e' : '#7cb85e'
  const hi = sunny ? '#bde086' : '#a0d276'
  px(ctx, x, y + 1, 1, 2, shade)
  px(ctx, x + 2, y, 1, 3, shade)
  px(ctx, x + 4, y + 1, 1, 2, shade)
  px(ctx, x, y, 1, 1, mid)
  px(ctx, x + 2, y - 1, 1, 2, hi)
  px(ctx, x + 4, y, 1, 1, mid)
}

function drawPathStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  px(ctx, x, y + 1, w, h, '#c7b085')
  px(ctx, x, y, w - 1, h - 1, '#ece2c6')
  px(ctx, x + 1, y, Math.max(1, w - 3), 1, '#f8f2df')
}

function drawCoastalRock(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean): void {
  const rx = big ? 8 : 5
  const ry = big ? 4 : 3
  px(ctx, x - rx + 1, y + ry - 1, rx * 2 - 1, 2, 'rgba(63, 98, 120, 0.24)')
  px(ctx, x - rx, y - ry + 2, rx * 2, ry * 2 - 1, '#756f64')
  px(ctx, x - rx + 1, y - ry + 1, rx * 2 - 2, ry * 2 - 2, '#a8a18e')
  px(ctx, x - rx + 2, y - ry, rx * 2 - 4, ry, '#d4ccb2')
  px(ctx, x - rx + 3, y - ry, Math.max(2, rx - 1), 1, '#f5eed8')
  px(ctx, x - rx + 1, y + ry - 2, 3, 2, '#68a254')
}

function drawBeachDetail(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number): void {
  if (kind === 0) {
    px(ctx, x - 2, y, 5, 2, '#d6a896')
    px(ctx, x - 1, y - 2, 3, 3, '#faf0dc')
    px(ctx, x, y - 1, 1, 3, '#e8beaa')
  } else if (kind === 1) {
    px(ctx, x, y - 2, 1, 5, '#e8907e')
    px(ctx, x - 2, y, 5, 1, '#e8907e')
    px(ctx, x - 1, y + 1, 1, 2, '#cf7668')
    px(ctx, x + 1, y + 1, 1, 2, '#cf7668')
    px(ctx, x, y, 1, 1, '#fce0b2')
  } else {
    px(ctx, x - 4, y + 1, 9, 2, '#d4b88a')
    px(ctx, x - 4, y, 8, 2, '#966c4a')
    px(ctx, x - 3, y, 6, 1, '#c49a6e')
    px(ctx, x + 3, y - 1, 2, 1, '#b0835a')
  }
}

/**
 * 16-bit 星露谷式清新通透主岛地形层（640×480）：
 * - 清爽明快的大块阳光草坡分层（彻底去除细碎噪点与泥污感）
 * - 干净立体草埂 → 暖金沙滩 → 退潮湿沙 → 6 阶清澈海面
 * - 柔顺干净的奶油砂石主径 + 手工布置的步石、花丛与海边小景
 */
export function paintIslandTerrain(ctx: CanvasRenderingContext2D): void {
  const { width, height } = WORLD
  const img = ctx.createImageData(width, height)
  const data = img.data

  for (let y = 0; y < height; y++) {
    const dy = (y - WORLD.cy) / WORLD.ry
    for (let x = 0; x < width; x++) {
      const dx = (x - WORLD.cx) / WORLD.rx
      const angle = Math.atan2(dy, dx)
      const d = Math.hypot(dx, dy) / coastRadius(angle)
      const bayer = bayerAt(x, y)

      const nMacro = smoothNoise(x, y, 42, 1)
      const nMid = smoothNoise(x, y, 20, 2)

      // 柔和流畅的海岸草缘轮廓（零毛刺）
      const grassEdge = 0.840
        + Math.sin(x * 0.055 + y * 0.025) * 0.008
        + (nMid - 0.5) * 0.016

      let rgb: readonly [number, number, number]

      if (d < grassEdge) {
        // 清爽通透的星露谷大块阳光草坪分层（零高频棋盘抖动）
        const northCool = Math.max(0, (192 - y) / 155) * 0.22
        const meadowTone = nMacro * 0.72 + nMid * 0.28 - northCool
        if (meadowTone < 0.34) rgb = PAL.grassShade
        else if (meadowTone < 0.60) rgb = PAL.grassBase
        else if (meadowTone < 0.80) rgb = PAL.grassWarm
        else rgb = PAL.grassSun

        // 干净利落的 2px 立体草埂收边
        if (d > grassEdge - 0.014) {
          rgb = d > grassEdge - 0.007 ? PAL.grassRim : PAL.grassShade
        }
      } else if (d < 0.966) {
        // 干净柔和的暖金沙滩：宽幅顺滑色带，无细碎黑点噪粒
        const upperGlow = d < grassEdge + 0.036
        const lowerBand = d > 0.934
        if (lowerBand) {
          const wt = (d - 0.934) / 0.032
          rgb = wt > 0.52 ? PAL.sandMid : PAL.sandWarm
        } else if (upperGlow && nMacro > 0.44) {
          rgb = PAL.sandHi
        } else {
          rgb = PAL.sandWarm
        }
      } else if (d < 0.999) {
        // 退潮湿润浅沙带
        rgb = d > 0.978 ? PAL.sandWet : PAL.sandMid
      } else {
        // 6 阶澄澈海水：仅在窄色阶接缝处用轻量像素过渡，水面主体保持清透平滑
        const shoalShift = (nMacro - 0.5) * 0.036 + Math.sin(angle * 4 - 0.6) * 0.015
        const sd = d + shoalShift
        if (sd < 1.015) rgb = PAL.seaRim
        else if (sd < 1.058) {
          const t = (sd - 1.015) / 0.043
          rgb = t > 0.72 && bayer < (t - 0.72) / 0.28 ? PAL.seaShoal : PAL.seaShallow
        } else if (sd < 1.130) {
          const t = (sd - 1.058) / 0.072
          rgb = t > 0.76 && bayer < (t - 0.76) / 0.24 ? PAL.seaMid : PAL.seaShoal
        } else if (sd < 1.240) {
          const t = (sd - 1.130) / 0.110
          rgb = t > 0.78 && bayer < (t - 0.78) / 0.22 ? PAL.seaDeep : PAL.seaMid
        } else {
          const t = Math.min(1, (sd - 1.240) / 0.140)
          rgb = t > 0.75 && bayer < (t - 0.75) / 0.25 ? PAL.seaAbyss : PAL.seaDeep
        }
      }

      // 干净柔和的奶油砂石小径（流畅曲线、无脏污锯齿毛边）
      if (d < 0.955) {
        const wobble = Math.sin(x * 0.09 + y * 0.07) * 0.7 + (nMid - 0.5) * 1.1
        const pd = islandPathDistance(x, y) + wobble
        if (pd < 8.4) {
          if (pd < 4.5) rgb = PAL.pathCenter
          else if (pd < 7.1) rgb = PAL.pathMid
          else rgb = PAL.pathEdge
        }
      }

      // 干净单阶赛璐璐像素树影与建筑接地影（拒绝模糊发黑混合）
      if (d < grassEdge - 0.008) {
        let inShadow = false
        for (let ti = 0; ti < TREES.length; ti++) {
          const dtx = (x - (TREES[ti][0] + 3)) / 18
          const dty = (y - (TREES[ti][1] + 2)) / 8
          if (dtx * dtx + dty * dty < 1) {
            inShadow = true
            break
          }
        }
        if (!inShadow) {
          const chx = (x - (HOME.x + 2)) / 54
          const chy = (y - (HOME.y + 1)) / 13
          const tlx = (x - (TOWER.x + 2)) / 22
          const tly = (y - (TOWER.y + 2)) / 8
          if (chx * chx + chy * chy < 1 || tlx * tlx + tly * tly < 1) inShadow = true
        }
        if (inShadow && islandPathDistance(x, y) > 7.5) {
          rgb = PAL.grassShadow
        }
      }

      setPixel(data, (y * width + x) * 4, rgb)
    }
  }
  ctx.putImageData(img, 0, 0)

  // 手工精选的温暖踏脚步石（沿主路径疏落有致，不乱撒碎块）
  for (const [sx, sy, sw, sh] of [
    [318, 344, 6, 3], [316, 326, 7, 3], [317, 308, 6, 3],
    [301, 290, 7, 3], [286, 273, 7, 4], [274, 258, 6, 3],
    [258, 272, 6, 3], [238, 275, 7, 3],
    [314, 270, 7, 3], [344, 270, 7, 3], [374, 271, 6, 3],
    [404, 276, 7, 3], [435, 277, 6, 3], [462, 269, 6, 3],
    [382, 294, 6, 3], [404, 326, 6, 3],
  ] as const) {
    drawPathStone(ctx, sx, sy, sw, sh)
  }

  // 舒朗克制的柔嫩草簇（保留留白呼吸感，干净不凌乱）
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(hash2(i, 4) * width)
    const y = Math.floor(hash2(i, 8) * height)
    if (insideGardenRect(x, y) || insideCourtyard(x, y) || insidePicnic(x, y)) continue
    if (x > HOME.x - 56 && x < HOME.x + 58 && y > HOME.y - 44 && y < HOME.y + 12) continue
    if (x > TOWER.x - 24 && x < TOWER.x + 24 && y > TOWER.y - 24 && y < TOWER.y + 12) continue
    const d = landDistance(x, y)
    const pd = islandPathDistance(x, y)
    if (d < 0.79 && pd > 14 && i % 3 === 0) {
      drawGrassTuft(ctx, x, y, y > 208)
    } else if (d > 1.09 && i % 4 === 0) {
      // 清爽柔和的海面远波反光
      px(ctx, x, y, 6 + (i % 6), 1, d < 1.18 ? '#a4d4e6' : '#74aac9')
    }
  }

  // 成簇手工点缀的阳光野花与北林红白小蘑菇（自然聚落，拒绝盐粒散点）
  for (const [fx, fy, petal, core] of [
    [224, 174, '#fff8e6', '#ffd87a'], [232, 179, '#f6b8be', '#fff4cc'],
    [354, 198, '#fff8e6', '#ffd87a'], [363, 203, '#b9dcfa', '#fff5d1'],
    [418, 224, '#ffe399', '#e59a55'], [426, 229, '#fff8e6', '#ffd87a'],
    [164, 212, '#f6b8be', '#fff4cc'], [173, 216, '#fff8e6', '#ffd87a'],
    [340, 326, '#fff8e6', '#ffd87a'], [348, 332, '#ffe399', '#e59a55'],
    [452, 306, '#b9dcfa', '#fff5d1'], [460, 311, '#fff8e6', '#ffd87a'],
    [206, 324, '#ffe399', '#e59a55'], [215, 329, '#f6b8be', '#fff4cc'],
  ] as const) {
    drawWildflower(ctx, fx, fy, petal, core)
  }
  for (const [mx, my] of [[194, 168], [344, 152], [430, 176]] as const) {
    px(ctx, mx, my + 1, 2, 2, '#f6ebd4')
    px(ctx, mx - 1, my - 1, 4, 2, '#dc6d64')
    px(ctx, mx, my - 1, 1, 1, '#fff8ea')
  }

  // 手工摆放的海岸礁石群（避开码头与主航道）
  for (const [rx, ry, big] of [
    [98, 296, true], [108, 306, false], [120, 326, false],
    [514, 306, true], [502, 316, false], [486, 338, true],
    [228, 374, true], [239, 379, false], [404, 378, true],
    [136, 174, false], [496, 184, false],
  ] as const) {
    if (rx >= DOCK.left - 12 && rx <= DOCK.right + 12 && ry >= DOCK.top - 8) continue
    drawCoastalRock(ctx, rx, ry, big)
  }

  // 海边贝壳、海星与漂流木小景
  for (const [bx, by, kind] of [
    [248, 372, 0], [416, 365, 0], [452, 342, 1], [206, 345, 0],
    [275, 375, 1], [174, 336, 2], [446, 362, 2], [389, 379, 0],
  ] as const) {
    drawBeachDetail(ctx, bx, by, kind)
  }
}
