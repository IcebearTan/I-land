import { homeWalkable, type HomeGeometry, type Point, type Rect } from '../../interior/navigation'
import type { GardenState } from '../../garden/types'
import { GARDEN_BEDS } from './gardenArt'

export interface GardenInteraction {
  kind: 'bed' | 'almanac' | 'bouquets' | 'exit'
  slot?: number
  label: string
  point: Point
  promptX: number
  promptY: number
}

/**
 * 海风花圃自由漫步几何：
 * - 角色以脚底为坐标，四周可漫步于阳光草坪、奶油碎石庭院、花床过道及南向入园小径；
 * - 6 格高架花床、左右园艺台/邮花篮台、花棚立柱与角落陶盆/木桶为柔和碰撞体，确保花床间过道顺畅不卡脚。
 */
export const GARDEN_GEOMETRY: HomeGeometry = {
  walkable: { x: 14, y: 74, w: 292, h: 158 },
  walls: [
    // 花棚左右石质柱座
    { x: 83, y: 68, w: 10, h: 8 },
    { x: 227, y: 68, w: 10, h: 8 },
  ],
  furniture: [
    // 6 格高架有机壤土花床（36×24 碰撞核，花床间横向留 22px、纵向留 14px 顺畅过道）
    ...GARDEN_BEDS.map((b) => ({ x: b.x - 18, y: b.y - 10, w: 36, h: 24 })),
    // 左侧园艺工作台
    { x: 20, y: 116, w: 52, h: 26 },
    // 右侧邮花篮包装台
    { x: 256, y: 121, w: 44, h: 23 },
    // 西南红陶花盆组 & 东南橡木蓄水木桶
    { x: 64, y: 179, w: 13, h: 9 },
    { x: 250, y: 174, w: 14, h: 13 },
  ],
}

export const GARDEN_WORKBENCH_RECT: Rect = { x: 16, y: 100, w: 60, h: 48 }
export const GARDEN_BOUQUET_RECT: Rect = { x: 252, y: 106, w: 52, h: 44 }
export const GARDEN_EXIT_ANCHOR: Point = { x: 162, y: 224 }

function rectContains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
}

/** 返回距离当前角色最近的合法站立点，避免点击花床时绕远路。 */
export function nearestGardenStand(from: Point, candidates: readonly Point[]): Point {
  let best = candidates[0]
  let bestDist = Infinity
  for (const c of candidates) {
    if (!homeWalkable(GARDEN_GEOMETRY, c.x, c.y)) continue
    const d = Math.hypot(c.x - from.x, c.y - from.y)
    if (d < bestDist) {
      bestDist = d
      best = c
    }
  }
  return best
}

export function bedStandCandidates(slot: number): Point[] {
  const bed = GARDEN_BEDS[slot]
  if (!bed) return []
  return [
    { x: bed.x, y: bed.y + 20 },
    { x: bed.x, y: bed.y - 18 },
    { x: bed.x - 24, y: bed.y + 2 },
    { x: bed.x + 24, y: bed.y + 2 },
  ]
}

export const WORKBENCH_STANDS: readonly Point[] = [
  { x: 46, y: 148 },
  { x: 46, y: 108 },
  { x: 78, y: 130 },
]

export const BOUQUET_STANDS: readonly Point[] = [
  { x: 278, y: 150 },
  { x: 278, y: 113 },
  { x: 249, y: 132 },
]

/** 根据花床当前状态生成贴心交互提示文案。 */
function bedActionLabel(slot: number, state: GardenState | null): string {
  const plot = state?.plots[slot]
  if (!plot || plot.stage === 'empty' || !plot.flower_id) return `播种 · 花床 #${slot + 1}`
  const name = state?.almanac.find((a) => a.id === plot.flower_id)?.name ?? '花朵'
  if (plot.stage === 'bloom') return `收获 · ${name}`
  if (!plot.soil_wet) return `浇水 · ${name}`
  return `照料 · ${name}`
}

/** 判定点击画布坐标是否命中交互物体（花床 / 园艺台 / 邮花篮）。 */
export function hitGardenObject(p: Point, from: Point, state: GardenState | null): GardenInteraction | null {
  for (const bed of GARDEN_BEDS) {
    if (Math.abs(p.x - bed.x) <= 22 && Math.abs(p.y - bed.y) <= 17) {
      return {
        kind: 'bed',
        slot: bed.slot,
        label: bedActionLabel(bed.slot, state),
        point: nearestGardenStand(from, bedStandCandidates(bed.slot)),
        promptX: bed.x,
        promptY: bed.y - 24,
      }
    }
  }
  if (rectContains(GARDEN_WORKBENCH_RECT, p)) {
    return {
      kind: 'almanac',
      label: '翻看海风花谱',
      point: nearestGardenStand(from, WORKBENCH_STANDS),
      promptX: 46,
      promptY: 96,
    }
  }
  if (rectContains(GARDEN_BOUQUET_RECT, p)) {
    return {
      kind: 'bouquets',
      label: '打开邮花篮',
      point: nearestGardenStand(from, BOUQUET_STANDS),
      promptX: 278,
      promptY: 104,
    }
  }
  return null
}

/** 根据角色当前站位寻找最近的近身可交互目标（按 E / 空格 / 交互按钮触发）。 */
export function findNearbyGardenInteraction(pos: Point, state: GardenState | null): GardenInteraction | null {
  let best: { item: GardenInteraction; dist: number } | null = null
  const consider = (item: GardenInteraction, dist: number, maxDist: number) => {
    if (dist > maxDist) return
    if (!best || dist < best.dist) best = { item, dist }
  }

  // 6 格花床（靠近任意一侧即可交互）
  for (const bed of GARDEN_BEDS) {
    const dx = Math.max(0, Math.abs(pos.x - bed.x) - 18)
    const dy = Math.max(0, Math.abs(pos.y - bed.y) - 12)
    const dist = Math.hypot(dx, dy)
    consider(
      {
        kind: 'bed',
        slot: bed.slot,
        label: bedActionLabel(bed.slot, state),
        point: { x: bed.x, y: bed.y },
        promptX: bed.x,
        promptY: bed.y - 24,
      },
      dist,
      14,
    )
  }

  // 左侧园艺台（花谱图鉴）
  const wbDx = Math.max(0, Math.abs(pos.x - 46) - 27)
  const wbDy = Math.max(0, Math.abs(pos.y - 128) - 14)
  consider(
    {
      kind: 'almanac',
      label: '翻看海风花谱',
      point: { x: 46, y: 128 },
      promptX: 46,
      promptY: 96,
    },
    Math.hypot(wbDx, wbDy),
    15,
  )

  // 右侧邮花篮台
  const bqDx = Math.max(0, Math.abs(pos.x - 278) - 23)
  const bqDy = Math.max(0, Math.abs(pos.y - 132) - 13)
  consider(
    {
      kind: 'bouquets',
      label: '打开邮花篮',
      point: { x: 278, y: 132 },
      promptX: 278,
      promptY: 104,
    },
    Math.hypot(bqDx, bqDy),
    15,
  )

  // 南向花径出口（回主岛）
  const exitDist = Math.hypot(pos.x - GARDEN_EXIT_ANCHOR.x, pos.y - GARDEN_EXIT_ANCHOR.y)
  consider(
    {
      kind: 'exit',
      label: '沿小径回主岛',
      point: GARDEN_EXIT_ANCHOR,
      promptX: GARDEN_EXIT_ANCHOR.x,
      promptY: GARDEN_EXIT_ANCHOR.y - 22,
    },
    exitDist,
    18,
  )

  return best ? (best as { item: GardenInteraction; dist: number }).item : null
}
