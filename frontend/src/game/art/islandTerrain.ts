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

/** 平滑多频值噪声（确定性、零闪烁，用于草地暖斑、水下沙洲与林荫肌理）。 */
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

function mixRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

const PAL = {
  seaAbyss: [49, 96, 142] as const,
  seaDeep: [63, 111, 158] as const,
  seaMid: [80, 134, 178] as const,
  seaShoal: [104, 162, 198] as const,
  seaShallow: [130, 187, 214] as const,
  seaRim: [162, 210, 226] as const,
  sandWet: [204, 179, 134] as const,
  sandMid: [232, 207, 158] as const,
  sandWarm: [244, 222, 174] as const,
  sandHi: [251, 236, 198] as const,
  dryEdge: [184, 191, 120] as const,
  grassRim: [91, 148, 76] as const,
  grassShade: [98, 154, 78] as const,
  grassBase: [122, 182, 94] as const,
  grassWarm: [142, 196, 102] as const,
  grassSun: [162, 208, 114] as const,
  pathEdge: [185, 154, 108] as const,
  pathMid: [223, 197, 147] as const,
  pathCenter: [238, 216, 170] as const,
  pathStone: [204, 195, 168] as const,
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
  px(ctx, x, y + 1, 1, 3, '#3f6f42')
  px(ctx, x - 2, y + 2, 2, 1, '#5d964b')
  px(ctx, x + 1, y + 3, 2, 1, '#5d964b')
  px(ctx, x - 1, y - 1, 3, 3, petal)
  px(ctx, x - 2, y, 5, 1, petal)
  px(ctx, x, y, 1, 1, core)
}

function drawGrassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, sunny: boolean): void {
  const dark = sunny ? '#5d964b' : '#4a7f44'
  const mid = sunny ? '#7ab85d' : '#639b4f'
  const hi = sunny ? '#b0d576' : '#8ec46a'
  px(ctx, x - 1, y + 2, 5, 1, dark)
  px(ctx, x, y, 1, 3, mid)
  px(ctx, x + 2, y - 1, 1, 4, mid)
  px(ctx, x + 4, y + 1, 1, 2, dark)
  px(ctx, x, y - 1, 1, 1, hi)
  px(ctx, x + 2, y - 2, 1, 1, hi)
}

function drawCoastalRock(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean): void {
  const rx = big ? 8 : 5
  const ry = big ? 4 : 3
  px(ctx, x - rx + 1, y + ry - 1, rx * 2 - 1, 3, 'rgba(63, 98, 120, 0.34)')
  px(ctx, x - rx, y - ry + 2, rx * 2, ry * 2 - 1, '#6f6a5f')
  px(ctx, x - rx + 1, y - ry + 1, rx * 2 - 2, ry * 2 - 2, '#9e9784')
  px(ctx, x - rx + 2, y - ry, rx * 2 - 4, ry, '#cbc3a8')
  px(ctx, x - rx + 3, y - ry, Math.max(2, rx - 1), 1, '#f3ebd4')
  // 石脚青苔与小石子
  px(ctx, x - rx + 1, y + ry - 2, 3, 2, '#5a8e4a')
  px(ctx, x + rx - 2, y + ry - 1, 2, 1, '#b8b095')
}

function drawBeachDetail(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number): void {
  if (kind === 0) {
    // 扇贝壳
    px(ctx, x - 2, y, 5, 2, '#cfa08e')
    px(ctx, x - 1, y - 2, 3, 3, '#f7ead3')
    px(ctx, x, y - 1, 1, 3, '#e5b8a4')
  } else if (kind === 1) {
    // 小海星
    px(ctx, x, y - 2, 1, 5, '#e28876')
    px(ctx, x - 2, y, 5, 1, '#e28876')
    px(ctx, x - 1, y + 1, 1, 2, '#c96f62')
    px(ctx, x + 1, y + 1, 1, 2, '#c96f62')
    px(ctx, x, y, 1, 1, '#fbd1a2')
  } else {
    // 漂流木段
    px(ctx, x - 4, y + 1, 9, 2, '#c7ab7c')
    px(ctx, x - 4, y, 8, 2, '#8b6242')
    px(ctx, x - 3, y, 6, 1, '#b88e64')
    px(ctx, x + 3, y - 1, 2, 1, '#a57952')
  }
}

/**
 * 16-bit 星露谷级主岛 1px 精细地形层（640×480）：
 * - 逐像素 6 阶海洋深度 + 有序 Bayer 像素抖动 + 浅滩透影
 * - 湿沙潮线 / 暖金沙滩微风沙纹 / 有机草缘过渡
 * - 阳光草坡暖绿、林荫清凉苔藓、树冠林下柔影、错落夯土碎石小径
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

      const nMacro = smoothNoise(x, y, 28, 1)
      const nMid = smoothNoise(x, y, 11, 2)
      const nFine = smoothNoise(x, y, 4.5, 3)

      const grassEdge = 0.836
        + Math.sin(x * 0.075 + y * 0.03) * 0.009
        + (nMid - 0.5) * 0.022
        + (nFine - 0.5) * 0.011

      let rgb: readonly [number, number, number]

      if (d < grassEdge) {
        // 草地分层：北林清凉微暗，中心暖阳明快，带细腻星露谷风吹草纹
        const northCool = Math.max(0, (195 - y) / 145) * 0.24
        const meadowTone = nMacro * 0.62 + nMid * 0.28 + nFine * 0.1 - northCool
        if (meadowTone < 0.34 + (bayer - 0.5) * 0.11) rgb = PAL.grassShade
        else if (meadowTone < 0.60 + (bayer - 0.5) * 0.12) rgb = PAL.grassBase
        else if (meadowTone < 0.81 + (bayer - 0.5) * 0.12) rgb = PAL.grassWarm
        else rgb = PAL.grassSun

        // 草坡靠近沙滩外沿略微加深形成微小立体草埂
        if (d > grassEdge - 0.022) {
          rgb = d > grassEdge - 0.010 || bayer > 0.55 ? PAL.grassRim : PAL.grassShade
        }
      } else if (d < grassEdge + 0.014) {
        rgb = bayer < 0.68 ? PAL.grassRim : PAL.dryEdge
      } else if (d < grassEdge + 0.030) {
        const t = (d - (grassEdge + 0.014)) / 0.016
        rgb = bayer > t ? PAL.dryEdge : PAL.sandWarm
      } else if (d < 0.966) {
        // 温暖沙滩 + 细腻海风波状沙脊
        const ripple = Math.sin((x * 0.16 + y * 0.22) + nMid * 3.2) * 0.5 + 0.5
        const sandVal = ripple * 0.5 + nFine * 0.5
        if (d > 0.935) {
          const wt = (d - 0.935) / 0.031
          rgb = bayer < wt ? PAL.sandMid : PAL.sandWarm
        } else if (sandVal > 0.66 + (bayer - 0.5) * 0.18) {
          rgb = PAL.sandHi
        } else if (sandVal < 0.28 + (bayer - 0.5) * 0.14) {
          rgb = PAL.sandMid
        } else {
          rgb = PAL.sandWarm
        }
      } else if (d < 0.999) {
        // 湿润退潮沙带
        const wt = (d - 0.966) / 0.033
        rgb = bayer < wt * 0.85 ? PAL.sandWet : PAL.sandMid
      } else {
        // 6 阶海洋深度 + 水下浅滩沙洲暖调微透 + 有序像素抖动
        const shoalShift = (nMacro - 0.5) * 0.045 + Math.sin(angle * 4 - 0.6) * 0.018
        const sd = d + shoalShift
        if (sd < 1.015) rgb = bayer < 0.72 ? PAL.seaRim : PAL.seaShallow
        else if (sd < 1.062) {
          const t = (sd - 1.015) / 0.047
          rgb = bayer < t ? PAL.seaShoal : PAL.seaShallow
        } else if (sd < 1.135) {
          const t = (sd - 1.062) / 0.073
          rgb = bayer < t ? PAL.seaMid : PAL.seaShoal
        } else if (sd < 1.245) {
          const t = (sd - 1.135) / 0.11
          rgb = bayer < t ? PAL.seaDeep : PAL.seaMid
        } else {
          const t = Math.min(1, (sd - 1.245) / 0.18)
          rgb = bayer < t * 0.72 ? PAL.seaAbyss : PAL.seaDeep
        }
      }

      // 夯土碎石小径（边缘自然融草，中心温暖柔和，避免生硬贴片感）
      if (d < 0.955) {
        const pd = islandPathDistance(x, y) + (nFine - 0.5) * 2.1
        if (pd < 9.4) {
          if (pd < 5.6) {
            rgb = nFine > 0.62 && bayer > 0.45 ? PAL.pathCenter : PAL.pathMid
          } else if (pd < 7.8) {
            rgb = bayer < (pd - 5.6) / 2.2 ? PAL.pathEdge : PAL.pathMid
          } else if (bayer > (pd - 7.8) / 1.6) {
            rgb = PAL.pathEdge
          }
        }
      }

      // 树冠下方在草地烘焙柔和的林下斑驳树影（让树木真正长在岛上）
      if (d < grassEdge + 0.008) {
        let shade = 0
        for (let ti = 0; ti < TREES.length; ti++) {
          const tx = TREES[ti][0] + 4
          const ty = TREES[ti][1] + 2
          const dtx = (x - tx) / 23
          const dty = (y - ty) / 11
          const dist2 = dtx * dtx + dty * dty
          if (dist2 < 1) {
            shade = Math.max(shade, (1 - dist2) * 0.22)
          }
        }
        // 小屋与灯塔脚下的轻微接地投影
        const chx = (x - (HOME.x + 2)) / 62
        const chy = (y - (HOME.y + 1)) / 18
        if (chx * chx + chy * chy < 1) shade = Math.max(shade, (1 - (chx * chx + chy * chy)) * 0.16)
        const tlx = (x - (TOWER.x + 2)) / 27
        const tly = (y - (TOWER.y + 2)) / 11
        if (tlx * tlx + tly * tly < 1) shade = Math.max(shade, (1 - (tlx * tlx + tly * tly)) * 0.16)

        if (shade > 0.03) {
          rgb = mixRgb(rgb, [54, 92, 62], shade)
        }
      }

      setPixel(data, (y * width + x) * 4, rgb)
    }
  }
  ctx.putImageData(img, 0, 0)

  // 小径踏脚石、碎石纹与边缘草簇（避开三大核心功能区）
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(hash2(i, 41) * width)
    const y = Math.floor(hash2(i, 47) * height)
    if (insideGardenRect(x, y) || insideCourtyard(x, y) || insidePicnic(x, y)) continue
    const d = landDistance(x, y)
    const pd = islandPathDistance(x, y)
    if (d < 0.90 && pd < 5.2 && i % 2 === 0) {
      // 小径上的圆润浅色步石与暖棕细石
      const w = 3 + (i % 4)
      const h = 2 + (i % 2)
      px(ctx, x, y + 1, w, h, '#b59a72')
      px(ctx, x, y, w, Math.max(1, h - 1), i % 3 === 0 ? '#dfd6bb' : '#ecd9ae')
    } else if (d < 0.82 && pd >= 8 && pd < 11.5 && i % 3 === 0) {
      // 小径边缘被风吹起的零星草叶
      px(ctx, x, y, 2, 1, '#5d964b')
      px(ctx, x + 1, y - 1, 1, 1, '#98ca6b')
    }
  }

  // 成簇生态纹理：草丛、三叶草、野花丛、林间小蘑菇、沙滩贝壳与海面闪光微纹
  for (let i = 0; i < 950; i++) {
    const x = Math.floor(hash2(i, 4) * width)
    const y = Math.floor(hash2(i, 8) * height)
    if (insideGardenRect(x, y) || insideCourtyard(x, y) || insidePicnic(x, y)) continue
    if (x > HOME.x - 54 && x < HOME.x + 56 && y > HOME.y - 42 && y < HOME.y + 8) continue
    if (x > TOWER.x - 22 && x < TOWER.x + 22 && y > TOWER.y - 22 && y < TOWER.y + 10) continue

    const d = landDistance(x, y)
    const pd = islandPathDistance(x, y)

    if (d < 0.80 && pd > 12) {
      if (i % 5 === 0) {
        drawGrassTuft(ctx, x, y, y > 210)
      } else if (i % 19 === 0) {
        const palettes = [
          ['#fff7e4', '#ffd87a'],
          ['#f4b5b8', '#fff4cc'],
          ['#b9dcfa', '#fff5d1'],
          ['#ffe399', '#e59a55'],
        ] as const
        const [petal, core] = palettes[i % palettes.length]
        drawWildflower(ctx, x, y, petal, core)
      } else if (i % 47 === 0 && y < 195) {
        // 北林树荫下的红白迷你小蘑菇
        px(ctx, x, y + 1, 2, 2, '#f3e7ce')
        px(ctx, x - 1, y - 1, 4, 2, '#d4665e')
        px(ctx, x, y - 1, 1, 1, '#fff6e4')
      } else if (i % 13 === 0) {
        // 柔和三叶草暗点
        px(ctx, x, y, 2, 1, '#639b4f')
        px(ctx, x + 2, y + 1, 2, 1, '#92c768')
      }
    } else if (d > 0.88 && d < 0.96 && i % 4 === 0) {
      // 细腻沙滩小鹅卵石与高光砂砾
      px(ctx, x, y, 2, 1, '#d3b682')
      px(ctx, x + 1, y + 1, 1, 1, '#fbf1d3')
    } else if (d > 1.07 && i % 6 === 0) {
      // 柔和海面纹理微光
      px(ctx, x, y, 5 + (i % 7), 1, d < 1.16 ? '#99cde0' : '#6ca3c4')
      if (i % 12 === 0) px(ctx, x + 2, y + 2, 3, 1, '#588bb0')
    }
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

  // 海边贝壳、海星与漂流木故事小景
  for (const [bx, by, kind] of [
    [248, 372, 0], [416, 365, 0], [452, 342, 1], [206, 345, 0],
    [275, 375, 1], [174, 336, 2], [446, 362, 2], [389, 379, 0],
  ] as const) {
    drawBeachDetail(ctx, bx, by, kind)
  }
}
