import { hash2 } from '../art'
import { coastRadius, DOCK, HOME, LAMPS, landDistance, MAIL, TOWER, TREES, WORLD } from './island'
import { drawCompanionPebble, drawMossWisp, drawOrganicStone } from './stonework'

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

/** 平滑多频值噪声（确定性、零闪烁，用于细腻草丛深浅、风吹沙纹与水下沙洲）。 */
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
  // 6 阶澄澈海洋（保留丰富像素抖动层次）
  seaAbyss: [50, 97, 144] as const,
  seaDeep: [63, 112, 160] as const,
  seaMid: [81, 136, 180] as const,
  seaShoal: [106, 164, 200] as const,
  seaShallow: [133, 190, 216] as const,
  seaRim: [166, 213, 229] as const,
  // 干净暖金沙滩（微风沙纹 + 清爽湿潮线）
  sandWet: [208, 184, 140] as const,
  sandMid: [234, 211, 164] as const,
  sandWarm: [246, 226, 180] as const,
  sandHi: [252, 239, 204] as const,
  // 鲜活饱满的 4 阶星露谷草丛深浅（告别发灰发暗的荒芜感）
  grassRim: [95, 156, 80] as const,
  grassDeep: [108, 170, 86] as const,
  grassBase: [125, 188, 95] as const,
  grassWarm: [142, 200, 104] as const,
  grassSun: [159, 212, 115] as const,
  // 温暖磨旧的乡间土路（中心踩磨泛浅、两侧夯实暖沙、自然柔边）
  pathEdge: [206, 178, 131] as const,
  pathMid: [229, 204, 155] as const,
  pathWorn: [243, 224, 182] as const,
  pathHi: [250, 236, 202] as const,
}

const PAL_WINTER = {
  // 6 阶凛冬清澈冰海（偏冷澄澈蓝青 + 清晰 Bayer 像素抖动）
  seaAbyss: [34, 68, 106] as const,
  seaDeep: [46, 86, 128] as const,
  seaMid: [64, 110, 152] as const,
  seaShoal: [90, 142, 180] as const,
  seaShallow: [124, 176, 206] as const,
  seaRim: [180, 218, 234] as const,
  // 薄霜海岸沙滩
  sandWet: [164, 170, 174] as const,
  sandMid: [196, 194, 186] as const,
  sandWarm: [222, 218, 206] as const,
  sandHi: [242, 240, 232] as const,
  // 5 阶星露谷暖阳初雪地面（暖白受光 + 柔和冰蓝紫雪影，绝不发灰死白）
  grassRim: [164, 190, 216] as const,
  grassDeep: [191, 213, 232] as const,
  grassBase: [217, 232, 244] as const,
  grassWarm: [238, 244, 250] as const,
  grassSun: [252, 250, 245] as const,
  // 扫雪清出的温润冬日夯土小径（与雪原形成温暖对比）
  pathEdge: [176, 156, 130] as const,
  pathMid: [206, 186, 156] as const,
  pathWorn: [224, 206, 178] as const,
  pathHi: [238, 224, 200] as const,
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
  px(ctx, x, y + 1, 1, 3, '#4e8448')
  px(ctx, x - 2, y + 2, 2, 1, '#6aa654')
  px(ctx, x + 1, y + 3, 2, 1, '#6aa654')
  px(ctx, x - 1, y - 1, 3, 3, petal)
  px(ctx, x - 2, y, 5, 1, petal)
  px(ctx, x, y, 1, 1, core)
}

/** 轻盈细腻的阳光草簇（去除了笨重黑底横条，保留草叶深浅层次）。 */
function drawGrassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, sunny: boolean): void {
  const deep = sunny ? '#6da856' : '#5e994e'
  const mid = sunny ? '#91c96c' : '#7cb85e'
  const hi = sunny ? '#bce084' : '#a2d476'
  px(ctx, x, y + 1, 1, 2, deep)
  px(ctx, x + 2, y, 1, 3, deep)
  px(ctx, x + 4, y + 1, 1, 2, deep)
  px(ctx, x, y, 1, 1, mid)
  px(ctx, x + 2, y - 1, 1, 2, hi)
  px(ctx, x + 4, y, 1, 1, mid)
}

function drawCoastalRock(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean, winter = false): void {
  const rx = big ? 8 : 5
  const ry = big ? 4 : 3
  px(ctx, x - rx + 2, y + ry - 1, rx * 2 - 2, 2, 'rgba(63, 98, 120, 0.24)')
  px(ctx, x - rx, y - ry + 2, rx * 2, ry * 2 - 1, winter ? '#6c7076' : '#756f63')
  px(ctx, x - rx + 1, y - ry + 1, rx * 2 - 2, ry * 2 - 2, winter ? '#9ea3a6' : '#a69f8c')
  px(ctx, x - rx + 2, y - ry, rx * 2 - 4, ry, winter ? '#e6f0f8' : '#d2cab0')
  px(ctx, x - rx + 3, y - ry, Math.max(2, rx - 1), 1, winter ? '#fcfaf4' : '#f4edd6')
  if (winter) {
    px(ctx, x - rx + 2, y - ry + 1, rx * 2 - 4, 1, '#c6dcf0')
  } else {
    px(ctx, x - rx + 1, y + ry - 2, 3, 2, '#659e50')
  }
}

function drawWinterSnowDetail(ctx: CanvasRenderingContext2D, x: number, y: number, variant: number): void {
  if (variant === 0) {
    // 柔润雪波小丘（冰蓝影 + 暖白雪脊）
    px(ctx, x, y + 1, 5, 1, '#b6cde2')
    px(ctx, x + 1, y, 3, 1, '#fcfaf4')
  } else if (variant === 1) {
    // 探出雪面的冬青小枝与红浆果
    px(ctx, x, y + 1, 3, 1, '#2a4f44')
    px(ctx, x + 1, y, 2, 1, '#447664')
    px(ctx, x + 1, y, 1, 1, '#d94848')
  } else {
    // 细微雪晶反光星点
    px(ctx, x, y, 2, 1, '#fcfaf4')
    px(ctx, x + 1, y + 1, 1, 1, '#c7def2')
  }
}

function drawBeachDetail(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number): void {
  if (kind === 0) {
    px(ctx, x - 2, y, 5, 2, '#d4a694')
    px(ctx, x - 1, y - 2, 3, 3, '#faf0dc')
    px(ctx, x, y - 1, 1, 3, '#e7bcab')
  } else if (kind === 1) {
    px(ctx, x, y - 2, 1, 5, '#e68d7b')
    px(ctx, x - 2, y, 5, 1, '#e68d7b')
    px(ctx, x - 1, y + 1, 1, 2, '#cd7466')
    px(ctx, x + 1, y + 1, 1, 2, '#cd7466')
    px(ctx, x, y, 1, 1, '#fce0b2')
  } else {
    px(ctx, x - 4, y + 1, 9, 2, '#d2b688')
    px(ctx, x - 4, y, 8, 2, '#946a48')
    px(ctx, x - 3, y, 6, 1, '#c2986c')
    px(ctx, x + 3, y - 1, 2, 1, '#ad8158')
  }
}

/** 计算建筑、树木与路灯等真实遮挡物投下的克制像素软影（仅落在实际物体脚下，绝不乱撒脏斑）。 */
function objectShadowAt(x: number, y: number): number {
  let s = 0
  // 树木：紧凑椭圆树冠阴影（微向右下偏移，贴合树干与树冠）
  for (let ti = 0; ti < TREES.length; ti++) {
    const dtx = (x - (TREES[ti][0] + 3)) / 18
    const dty = (y - (TREES[ti][1] + 2)) / 8.5
    const r2 = dtx * dtx + dty * dty
    if (r2 < 1) s = Math.max(s, r2 < 0.58 ? 0.16 : 0.09)
  }
  // 小屋：仅沿屋脚与门前屋檐窄带轻落影（不压脏石板庭院）
  const chx = (x - (HOME.x + 2)) / 53
  const chy = (y - (HOME.y - 3)) / 13
  if (chx * chx + chy * chy < 1) s = Math.max(s, 0.14)
  // 灯塔底座紧凑阴影
  const tlx = (x - (TOWER.x + 2)) / 20
  const tly = (y - (TOWER.y + 1)) / 8
  if (tlx * tlx + tly * tly < 1) s = Math.max(s, 0.14)
  // 邮筒与三盏路灯脚下的微小接地影
  const mx = (x - (MAIL.x + 1)) / 9
  const my = (y - (MAIL.y + 1)) / 4.5
  if (mx * mx + my * my < 1) s = Math.max(s, 0.13)
  for (let li = 0; li < LAMPS.length; li++) {
    const lx = (x - (LAMPS[li][0] + 1)) / 7
    const ly = (y - (LAMPS[li][1] + 1)) / 3.5
    if (lx * lx + ly * ly < 1) s = Math.max(s, 0.12)
  }
  // 东侧观海长椅下方轻影（398, 241）
  if (x >= 380 && x <= 418 && y >= 239 && y <= 245) s = Math.max(s, 0.11)
  return s
}

/**
 * 16-bit 星露谷级精细主岛地形层（640×480）：
 * - 完整保留丰富的 Bayer 像素编织质感、微风沙纹与 6 阶海面抖动
 * - 草坪深浅鲜活明快，仅在树木/建筑/路灯/长椅下方克制投落真实遮挡阴影
 * - 乡间小径呈自然踩磨泛浅的温馨磨旧质感（告别破败黑斑）
 */
export function paintIslandTerrain(ctx: CanvasRenderingContext2D, winter = false): void {
  const { width, height } = WORLD
  const img = ctx.createImageData(width, height)
  const data = img.data
  const pal = winter ? PAL_WINTER : PAL
  const castShadowTint: readonly [number, number, number] = winter ? [118, 148, 184] : [56, 108, 66]

  for (let y = 0; y < height; y++) {
    const dy = (y - WORLD.cy) / WORLD.ry
    for (let x = 0; x < width; x++) {
      const dx = (x - WORLD.cx) / WORLD.rx
      const angle = Math.atan2(dy, dx)
      const d = Math.hypot(dx, dy) / coastRadius(angle)
      const bayer = bayerAt(x, y)

      const nMacro = smoothNoise(x, y, 28, 1)
      const nMid = smoothNoise(x, y, 12, 2)
      const nFine = smoothNoise(x, y, 5.5, 3)

      const grassEdge = 0.838
        + Math.sin(x * 0.068 + y * 0.028) * 0.008
        + (nMid - 0.5) * 0.018

      let rgb: readonly [number, number, number]

      if (d < grassEdge) {
        const northCool = Math.max(0, (186 - y) / 160) * 0.16
        const meadowTone = nMacro * 0.62 + nMid * 0.30 + nFine * 0.08 - northCool
        if (meadowTone < 0.30 + (bayer - 0.5) * 0.085) rgb = pal.grassDeep
        else if (meadowTone < 0.58 + (bayer - 0.5) * 0.095) rgb = pal.grassBase
        else if (meadowTone < 0.80 + (bayer - 0.5) * 0.095) rgb = pal.grassWarm
        else rgb = pal.grassSun

        if (d > grassEdge - 0.016) {
          rgb = d > grassEdge - 0.008 || bayer > 0.62 ? pal.grassRim : pal.grassDeep
        }
      } else if (d < grassEdge + 0.010) {
        const t = (d - grassEdge) / 0.010
        rgb = bayer > t ? pal.grassRim : pal.sandHi
      } else if (d < 0.966) {
        const ripple = Math.sin((x * 0.15 + y * 0.21) + nMid * 2.8) * 0.5 + 0.5
        const sandVal = ripple * 0.55 + nFine * 0.45
        if (d > 0.936) {
          const wt = (d - 0.936) / 0.030
          rgb = bayer < wt ? pal.sandMid : pal.sandWarm
        } else if (sandVal > 0.66 + (bayer - 0.5) * 0.16) {
          rgb = pal.sandHi
        } else if (sandVal < 0.26 + (bayer - 0.5) * 0.14) {
          rgb = pal.sandMid
        } else {
          rgb = pal.sandWarm
        }
      } else if (d < 0.999) {
        const wt = (d - 0.966) / 0.033
        rgb = bayer < wt * 0.82 ? pal.sandWet : pal.sandMid
      } else {
        const shoalShift = (nMacro - 0.5) * 0.042 + Math.sin(angle * 4 - 0.6) * 0.018
        const sd = d + shoalShift
        if (sd < 1.015) rgb = bayer < 0.72 ? pal.seaRim : pal.seaShallow
        else if (sd < 1.062) {
          const t = (sd - 1.015) / 0.047
          rgb = bayer < t ? pal.seaShoal : pal.seaShallow
        } else if (sd < 1.135) {
          const t = (sd - 1.062) / 0.073
          rgb = bayer < t ? pal.seaMid : pal.seaShoal
        } else if (sd < 1.245) {
          const t = (sd - 1.135) / 0.11
          rgb = bayer < t ? pal.seaDeep : pal.seaMid
        } else {
          const t = Math.min(1, (sd - 1.245) / 0.18)
          rgb = bayer < t * 0.72 ? pal.seaAbyss : pal.seaDeep
        }
      }

      if (d < 0.955) {
        const edgeWave = (nMid - 0.5) * 1.6 + (nFine - 0.5) * 0.9
        const pd = islandPathDistance(x, y) + edgeWave
        if (pd < 8.8) {
          const wear = nMid * 0.6 + nFine * 0.4
          if (pd < 3.6) {
            rgb = wear > 0.62 && bayer > 0.42 ? pal.pathHi : pal.pathWorn
          } else if (pd < 6.4) {
            const t = (pd - 3.6) / 2.8
            rgb = bayer > t + (wear - 0.5) * 0.25 ? pal.pathWorn : pal.pathMid
          } else if (pd < 7.9) {
            const t = (pd - 6.4) / 1.5
            rgb = bayer < t * 0.75 ? pal.pathEdge : pal.pathMid
          } else if (bayer > (pd - 7.9) / 0.95) {
            rgb = winter ? pal.grassBase : pal.pathEdge
          }
        }
      }

      if (d < grassEdge + 0.004) {
        const shade = objectShadowAt(x, y)
        if (shade > 0) {
          rgb = mixRgb(rgb, castShadowTint, winter ? shade * 1.18 : shade)
        }
      }

      setPixel(data, (y * width + x) * 4, rgb)
    }
  }
  ctx.putImageData(img, 0, 0)

  for (let i = 0; i < 240; i++) {
    const x = Math.floor(hash2(i, 41) * width)
    const y = Math.floor(hash2(i, 47) * height)
    if (insideGardenRect(x, y) || insideCourtyard(x, y) || insidePicnic(x, y)) continue
    const d = landDistance(x, y)
    const pd = islandPathDistance(x, y)
    if (d < 0.91 && pd < 4.8 && i % 3 === 0) {
      px(ctx, x, y, 2 + (i % 2), 1, winter ? (i % 2 === 0 ? '#efe4d0' : '#c7b296') : (i % 2 === 0 ? '#f6ebd0' : '#d8bf90'))
    } else if (d < 0.82 && pd >= 7.8 && pd < 9.6 && i % 7 === 0) {
      if (winter) {
        px(ctx, x, y, 2, 1, '#c8dff2')
        px(ctx, x + 1, y - 1, 1, 1, '#fcfaf4')
      } else {
        px(ctx, x, y, 2, 1, '#7ab85e')
        px(ctx, x + 1, y - 1, 1, 1, '#a9d778')
      }
    }
  }

  const roadStones: readonly (readonly [number, number, number, number, boolean, (readonly [number, number, boolean])?])[] = [
    [321, 345, 7, 1, false, [-6, 1, false]],
    [318, 326, 6, 0, true],
    [322, 307, 8, 2, false, [-6, -1, false]],
    [303, 290, 7, 1, true],
    [285, 272, 9, 0, false, [7, 2, true]],
    [272, 258, 8, 2, false],
    [259, 272, 7, 1, true],
    [237, 276, 6, 0, false, [6, -2, false]],
    [314, 270, 6, 2, true],
    [344, 271, 7, 0, false, [-6, 1, false]],
    [374, 271, 9, 1, true],
    [404, 276, 7, 2, false],
    [435, 277, 6, 0, true, [-6, 1, false]],
    [462, 269, 8, 1, false],
    [382, 294, 7, 0, true],
    [405, 326, 8, 2, false, [-6, -1, false]],
  ]
  const roadSurface = winter ? 'snow' : 'dirt'
  for (let i = 0; i < roadStones.length; i++) {
    const [sx, sy, shape, palIdx, flip, peb] = roadStones[i]
    drawOrganicStone(ctx, sx, sy, shape, palIdx, i * 19 + 5, roadSurface, flip)
    if (peb) drawCompanionPebble(ctx, sx + peb[0], sy + peb[1], peb[2], palIdx + 1, roadSurface)
  }
  for (const [mx, my, bloom] of [[277, 277, false], [326, 333, true], [381, 265, false], [229, 281, false]] as const) {
    drawMossWisp(ctx, mx, my, bloom, 0, 0, winter)
  }

  for (let i = 0; i < 620; i++) {
    const x = Math.floor(hash2(i, 4) * width)
    const y = Math.floor(hash2(i, 8) * height)
    if (insideGardenRect(x, y) || insideCourtyard(x, y) || insidePicnic(x, y)) continue
    if (x > HOME.x - 54 && x < HOME.x + 56 && y > HOME.y - 42 && y < HOME.y + 8) continue
    if (x > TOWER.x - 22 && x < TOWER.x + 22 && y > TOWER.y - 22 && y < TOWER.y + 10) continue

    const d = landDistance(x, y)
    const pd = islandPathDistance(x, y)

    if (d < 0.80 && pd > 12) {
      if (winter) {
        if (i % 14 === 0) drawWinterSnowDetail(ctx, x, y, 0)
        else if (i % 37 === 0) drawWinterSnowDetail(ctx, x, y, 1)
        else if (i % 29 === 0) drawWinterSnowDetail(ctx, x, y, 2)
      } else if (i % 6 === 0) {
        drawGrassTuft(ctx, x, y, y > 210)
      } else if (i % 23 === 0) {
        const palettes = [
          ['#fff8e6', '#ffd87a'],
          ['#f5b6bc', '#fff4cc'],
          ['#b9dcfa', '#fff5d1'],
          ['#ffe399', '#e59a55'],
        ] as const
        const [petal, core] = palettes[i % palettes.length]
        drawWildflower(ctx, x, y, petal, core)
      } else if (i % 53 === 0 && y < 192) {
        px(ctx, x, y + 1, 2, 2, '#f5ebd4')
        px(ctx, x - 1, y - 1, 4, 2, '#da6b62')
        px(ctx, x, y - 1, 1, 1, '#fff7e6')
      } else if (i % 21 === 0) {
        px(ctx, x, y, 2, 1, '#7ab85e')
        px(ctx, x + 2, y + 1, 2, 1, '#a9d778')
      }
    } else if (d > 0.88 && d < 0.96 && i % 7 === 0) {
      px(ctx, x, y, 2, 1, winter ? '#cfd4d6' : '#dcc292')
      px(ctx, x + 1, y + 1, 1, 1, winter ? '#f5f8fa' : '#fcf2d8')
    } else if (d > 1.07 && i % 6 === 0) {
      if (winter) {
        const seaCol = i % 18 === 0 ? '#fff3d2' : (d < 1.16 ? '#b8e0f0' : '#78aecf')
        px(ctx, x, y, 4 + (i % 6), 1, seaCol)
        if (i % 12 === 0) px(ctx, x + 2, y + 2, 3, 1, '#588cb2')
      } else {
        px(ctx, x, y, 5 + (i % 7), 1, d < 1.16 ? '#9dd0e2' : '#6fa6c6')
        if (i % 12 === 0) px(ctx, x + 2, y + 2, 3, 1, '#5d90b4')
      }
    }
  }

  for (const [rx, ry, big] of [
    [98, 296, true], [108, 306, false], [120, 326, false],
    [514, 306, true], [502, 316, false], [486, 338, true],
    [228, 374, true], [239, 379, false], [404, 378, true],
    [136, 174, false], [496, 184, false],
  ] as const) {
    if (rx >= DOCK.left - 12 && rx <= DOCK.right + 12 && ry >= DOCK.top - 8) continue
    drawCoastalRock(ctx, rx, ry, big, winter)
  }

  for (const [bx, by, kind] of [
    [248, 372, 0], [416, 365, 0], [452, 342, 1], [206, 345, 0],
    [275, 375, 1], [174, 336, 2], [446, 362, 2], [389, 379, 0],
  ] as const) {
    drawBeachDetail(ctx, bx, by, kind)
  }
}
