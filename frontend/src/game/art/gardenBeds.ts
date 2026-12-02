import Phaser from 'phaser'
import { isWinterSeason } from '../../visual/season'
import { hash2 } from '../art'
import { GARDEN_BEDS, GARDEN_BLEED_TOP, GARDEN_BLEED_X } from './gardenArt'

export const GARDEN_WET_SOIL_KEY = 'garden-bed-wet-v2'

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const

function bayerAt(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

function soilNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale
  const sy = y / scale
  const ix = Math.floor(sx)
  const iy = Math.floor(sy)
  const fx = sx - ix
  const fy = sy - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix + seed * 19, iy + seed * 37)
  const b = hash2(ix + 1 + seed * 19, iy + seed * 37)
  const c = hash2(ix + seed * 19, iy + 1 + seed * 37)
  const d = hash2(ix + 1 + seed * 19, iy + 1 + seed * 37)
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy
}

const SOIL_W = 36
const SOIL_H = 23

/**
 * 计算花床内部松软有机壤土的起伏高度（0..1）：
 * 柔和起伏的翻土土垄 + 中心微隆种植土丘 + 边缘自然收低，彻底告别生硬直尺横线与木箱感。
 */
function loamHeightAt(lx: number, ly: number, seed: number): number {
  const nx = (lx - (SOIL_W - 1) / 2) / (SOIL_W / 2)
  const ny = (ly - (SOIL_H - 1) / 2) / (SOIL_H / 2)
  // 边缘微凹贴合木框内壁，呈现土面松软饱满的拱起体积感
  const edgeFade = Math.max(0, 1 - Math.pow(nx, 4) * 0.72 - Math.pow(ny, 4) * 0.68)
  // 3 道手翻曲线土垄（随噪声微弯，绝非僵直板条）
  const waveShift = (soilNoise(lx, ly, 7.5, seed + 3) - 0.5) * 2.4
  const ridge = Math.sin((ly + waveShift) * 0.88 + seed * 0.7) * 0.5 + 0.5
  // 中心轻柔种花土堆（与花朵根部自然咬合）
  const centerMound = Math.max(0, 1 - Math.hypot(nx * 1.15, (ny - 0.14) * 1.35)) * 0.36
  // 颗粒感碎土块（中频团粒 + 细频颗粒）
  const clods = soilNoise(lx, ly, 3.2, seed + 11) * 0.42 + hash2(lx + seed * 29, ly + seed * 53) * 0.22
  return Math.max(0, Math.min(1, (ridge * 0.36 + clods) * (0.48 + edgeFade * 0.52) + centerMound))
}

/** 绘制单格 16-bit 精致低矮蜜色橡木花床 + 真实松软手翻壤土（告别“木箱子”观感）。 */
export function drawOrganicSoilBed(ctx: CanvasRenderingContext2D, cx: number, cy: number, slot: number): void {
  const x = cx - 21
  const y = cy - 16
  const soilX = x + 3
  const soilY = y + 3

  // 1. 高对比度浅蜜橡木低矮花床围边（浅暖木色与深润黑褐土壤清晰分离，呈现立体 3/4 俯视感）
  // 外轮廓线（柔和去锐角，告别硬邦邦木箱）
  px(ctx, x + 1, y, 40, 1, '#5c371d')
  px(ctx, x + 1, y + 31, 40, 1, '#4c2c16')
  px(ctx, x, y + 1, 1, 30, '#5c371d')
  px(ctx, x + 41, y + 1, 1, 30, '#5c371d')

  // 浅蜜橡木受光顶框与左右侧窄缘
  px(ctx, x + 1, y + 1, 40, 2, '#ecd094')
  px(ctx, x + 1, y + 1, 40, 1, '#fae5b4')
  px(ctx, x + 1, y + 3, 2, 24, '#d9ab68')
  px(ctx, x + 1, y + 3, 1, 24, '#f0d399')
  px(ctx, x + 39, y + 3, 2, 24, '#c4904f')
  px(ctx, x + 40, y + 3, 1, 24, '#a6733b')

  // 前侧微立面木板（明确厚度与精致木拼缝，不用货箱四角铁钉）
  px(ctx, x + 1, y + 26, 40, 2, '#e6c281')
  px(ctx, x + 1, y + 28, 40, 3, '#b57e46')
  px(ctx, x + 1, y + 30, 40, 1, '#8c5a2e')
  // 细微木板拼接纹理
  px(ctx, x + 14, y + 1, 1, 2, '#c89756')
  px(ctx, x + 28, y + 1, 1, 2, '#c89756')
  px(ctx, x + 15, y + 27, 1, 4, '#8c5a2e')
  px(ctx, x + 27, y + 27, 1, 4, '#8c5a2e')
  // 温和木榫角柱（浅棕自然融合，绝不像集装箱）
  for (const [px0, py0] of [[x + 1, y + 1], [x + 39, y + 1], [x + 1, y + 26], [x + 39, y + 26]] as const) {
    px(ctx, px0, py0, 2, 2, '#d19e5c')
    px(ctx, px0, py0, 1, 1, '#fff0c8')
  }

  // 2. 逐像素有机翻土肥沃壤土（36×23，每格带独立种子呈现自然细微差异）
  const seed = slot + 1
  for (let ly = 0; ly < SOIL_H; ly++) {
    for (let lx = 0; lx < SOIL_W; lx++) {
      // 四角 1px 内收木框阴影过渡，让土池略带圆润有机感
      const corner = (lx === 0 || lx === SOIL_W - 1) && (ly === 0 || ly === SOIL_H - 1)
      if (corner) {
        px(ctx, soilX + lx, soilY + ly, 1, 1, '#8c5d33')
        continue
      }
      // 紧贴上/左木框内壁的 1px 凹陷影，立刻显出“土在框里、有纵深”
      if (ly === 0) {
        px(ctx, soilX + lx, soilY + ly, 1, 1, '#3b2215')
        continue
      }
      if (lx === 0 && ly < SOIL_H - 1) {
        px(ctx, soilX + lx, soilY + ly, 1, 1, '#462a1a')
        continue
      }

      const h = loamHeightAt(lx, ly, seed)
      const bayer = bayerAt(lx + slot * 3, ly + slot * 5)
      const grit = hash2(lx * 3 + seed * 41, ly * 3 + seed * 67)
      let col: string
      if (h < 0.24 + (bayer - 0.5) * 0.10) col = '#3f2518'
      else if (h < 0.44 + (bayer - 0.5) * 0.11) col = '#543321'
      else if (h < 0.65 + (bayer - 0.5) * 0.11) col = '#6b432b'
      else if (h < 0.82 + (bayer - 0.5) * 0.10) col = '#835639'
      else col = '#9c6e4d'

      // 极稀疏的自然细沙/腐殖矿物小微粒（增加真实泥土触感）
      if (grit > 0.965 && ly > 2 && ly < SOIL_H - 2 && lx > 2 && lx < SOIL_W - 2) {
        col = '#bfa07a'
      }
      px(ctx, soilX + lx, soilY + ly, 1, 1, col)
    }
  }

  // 3. 几颗手点立体小土块（亮顶 + 暗底，强化松软翻土的凹凸触感）
  const clods: ReadonlyArray<readonly [number, number]> = [
    [6 + (slot % 3), 5],
    [25 - (slot % 3), 7],
    [11 + (slot % 2) * 2, 16],
    [26 - (slot % 2), 17],
    [17, 10 + (slot % 2)],
  ]
  for (const [clx, cly] of clods) {
    px(ctx, soilX + clx, soilY + cly + 1, 2, 1, '#3d2416')
    px(ctx, soilX + clx, soilY + cly, 2, 1, '#9b6d4c')
  }

  const winter = isWinterSeason()
  // 4. 贴着花床内角或底边冒出的一两叶微小青苔/嫩芽（冬季换为细雪霜缘与花床顶框薄雪）
  if (winter) {
    // 顶框左右雪缘与四角小积雪帽（留出中间 6px 橡木本色，层次自然不死白）
    px(ctx, x + 2, y, 12, 2, '#eef5fc')
    px(ctx, x + 3, y, 10, 1, '#fcfaf5')
    px(ctx, x + 28, y, 11, 2, '#eef5fc')
    px(ctx, x + 29, y, 9, 1, '#fcfaf5')
    px(ctx, x + 2, y + 2, 9, 1, '#b8d0e6')
    px(ctx, x + 30, y + 2, 8, 1, '#b8d0e6')
    // 干土边缘极克制的几粒初雪细霜（浇温水后由湿润深土覆盖，呈现出温水融霜效果）
    const frostPts: ReadonlyArray<readonly [number, number]> = [
      [3 + (slot % 3), 2],
      [29 - (slot % 2), 3],
      [5, SOIL_H - 3],
      [SOIL_W - 6, SOIL_H - 2],
    ]
    for (const [fx, fy] of frostPts) {
      px(ctx, soilX + fx, soilY + fy, 2, 1, '#dceaf6')
      px(ctx, soilX + fx, soilY + fy, 1, 1, '#fcfaf5')
    }
  } else if (slot % 2 === 0) {
    px(ctx, soilX + 1, soilY + SOIL_H - 2, 2, 1, '#589448')
    px(ctx, soilX + 2, soilY + SOIL_H - 3, 1, 1, '#8cc866')
  } else {
    px(ctx, soilX + SOIL_W - 3, soilY + SOIL_H - 2, 2, 1, '#589448')
    px(ctx, soilX + SOIL_W - 2, soilY + SOIL_H - 3, 1, 1, '#8cc866')
  }

  // 5. 极克制的 2 粒翻土撒落在碎石边的小泥渣（自然园艺生活感）
  if (slot === 0 || slot === 4) {
    px(ctx, x + 7 + slot, y + 33, 2, 1, '#7c5136')
    px(ctx, x + 11 + slot, y + 34, 1, 1, '#986c4c')
  }
}

/** 烘焙全部 6 格有机壤土花床到海风花圃底图。 */
export function paintGardenSoilBeds(ctx: CanvasRenderingContext2D): void {
  for (const bed of GARDEN_BEDS) {
    drawOrganicSoilBed(ctx, bed.x, bed.y, bed.slot)
  }
}

/**
 * 生成 36×23 浇水后深润有机湿土像素纹理（取代半透明深棕方框）：
 * 边缘自然渗透收边 + 深醇黑褐湿壤团粒 + 细微水光反光点，浇水效果真实细腻。
 */
export function ensureGardenSoilTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(GARDEN_WET_SOIL_KEY)) return
  const tex = scene.textures.createCanvas(GARDEN_WET_SOIL_KEY, SOIL_W, SOIL_H)
  if (!tex) return
  const ctx = tex.getContext()
  ctx.clearRect(0, 0, SOIL_W, SOIL_H)

  for (let ly = 0; ly < SOIL_H; ly++) {
    for (let lx = 0; lx < SOIL_W; lx++) {
      const nx = (lx - (SOIL_W - 1) / 2) / (SOIL_W / 2)
      const ny = (ly - (SOIL_H - 1) / 2) / (SOIL_H / 2)
      const edgeNoise = (soilNoise(lx, ly, 4.5, 9) - 0.5) * 0.16
      // 有机水渍渗透边界：最外缘 1-2px 留给干土自然晕染，绝不是直边贴纸
      if (Math.pow(nx, 4) + Math.pow(ny, 4) + edgeNoise > 0.86) continue

      const h = loamHeightAt(lx, ly, 2)
      const bayer = bayerAt(lx, ly)
      let col: string
      if (h < 0.28 + (bayer - 0.5) * 0.10) col = '#2a160c'
      else if (h < 0.54 + (bayer - 0.5) * 0.11) col = '#3b2113'
      else if (h < 0.78 + (bayer - 0.5) * 0.10) col = '#4e2d1b'
      else col = '#633c26'

      // 湿润土块顶部零星微亮水膜光泽
      const sheen = hash2(lx * 5 + 13, ly * 5 + 29)
      if (h > 0.74 && sheen > 0.90) col = '#8c6951'

      ctx.fillStyle = col
      ctx.fillRect(lx, ly, 1, 1)
    }
  }
  tex.refresh()
}
