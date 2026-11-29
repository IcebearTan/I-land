import { homeWalkable, type HomeGeometry, type Point, type Rect } from '../../interior/navigation'
import type { StudyAccount } from '../../study/types'
import { STUDY_LAYOUT } from './studyLayout'

export type StudyInteractionKind = 'seat' | 'bookshelf' | 'window' | 'clock' | 'tea' | 'stairs'

export interface StudyInteraction {
  kind: StudyInteractionKind
  label: string
  point: Point
  promptX: number
  promptY: number
}

/**
 * 二楼星光阁楼自由漫步几何（固定 320×304 像素空间）：
 * - 可走区域覆盖书柜前、书桌左右两侧、编织地毯及右下下楼木梯口；
 * - 书柜底座与橡木双人书桌（含椅子）为碰撞体，避免角色穿模。
 */
export const STUDY_GEOMETRY: HomeGeometry = {
  walkable: { x: 14, y: 184, w: 292, h: 66 },
  walls: [],
  furniture: [
    // 左侧橡木大书柜底座
    { x: 14, y: 180, w: 62, h: 8 },
    // 中央双人橡木书桌 + 两把椅子占地
    { x: 74, y: 160, w: 172, h: 41 },
  ],
}

export const STUDY_STAIRS_RECT: Rect = { x: 262, y: 224, w: 40, h: 24 }
export const STUDY_STAIRS_STAND: Point = { x: 280, y: 236 }
export const STUDY_BOOKSHELF_STAND: Point = { x: 46, y: 198 }
export const STUDY_CLOCK_STAND: Point = { x: 268, y: 196 }
export const STUDY_TEA_STAND: Point = { x: 160, y: 208 }

function rectContains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function studySeatIndex(account: StudyAccount): 0 | 1 {
  return account === 'bear' ? 0 : 1
}

export function studySeatPoint(account: StudyAccount): Point {
  return { x: STUDY_LAYOUT.seats[studySeatIndex(account)], y: STUDY_LAYOUT.actorY }
}

/** 自己书桌椅子后方的自然站立/起身位置。 */
export function studySeatStand(account: StudyAccount): Point {
  return { x: STUDY_LAYOUT.seats[studySeatIndex(account)], y: 212 }
}

export function clampStudyPoint(p: Point): Point {
  const { walkable } = STUDY_GEOMETRY
  return {
    x: clamp(p.x, walkable.x + 5, walkable.x + walkable.w - 5),
    y: clamp(p.y, walkable.y + 5, walkable.y + walkable.h - 2),
  }
}

export function nearestStudyStand(from: Point, candidates: readonly Point[]): Point {
  let best = clampStudyPoint(candidates[0] ?? from)
  let bestDist = Infinity
  for (const raw of candidates) {
    const c = clampStudyPoint(raw)
    if (!homeWalkable(STUDY_GEOMETRY, c.x, c.y)) continue
    const d = Math.hypot(c.x - from.x, c.y - from.y)
    if (d < bestDist) {
      bestDist = d
      best = c
    }
  }
  return best
}

/** 点击阁楼画布时判定是否命中可交互家具或下楼入口。 */
export function hitStudyObject(
  p: Point,
  from: Point,
  account: StudyAccount,
  localPose: 'walking' | 'seated',
  together: boolean,
): StudyInteraction | null {
  const mySeatX = STUDY_LAYOUT.seats[studySeatIndex(account)]
  const myStand = studySeatStand(account)

  // 1. 窗台小橘猫（两人同在时）或全景海景窗
  if (together && rectContains({ x: STUDY_LAYOUT.cat.x - 6, y: STUDY_LAYOUT.cat.y - 6, w: 30, h: 20 }, p)) {
    const stand = nearestStudyStand(from, [{ x: 254, y: 196 }, STUDY_TEA_STAND, myStand])
    return {
      kind: 'window',
      label: '摸摸窗台小橘猫',
      point: stand,
      promptX: STUDY_LAYOUT.cat.x + 8,
      promptY: STUDY_LAYOUT.cat.y - 12,
    }
  }
  if (rectContains(STUDY_LAYOUT.window, p)) {
    const stand = nearestStudyStand(from, [
      { x: 254, y: 196 },
      { x: 66, y: 198 },
      STUDY_TEA_STAND,
    ])
    return {
      kind: 'window',
      label: together ? '摸摸窗台小橘猫' : '远眺海景与灯塔',
      point: stand,
      promptX: STUDY_LAYOUT.cx,
      promptY: STUDY_LAYOUT.window.y + STUDY_LAYOUT.window.h - 10,
    }
  }

  // 2. 左侧橡木大书柜 & 地球仪
  if (rectContains({ x: STUDY_LAYOUT.shelf.x - 4, y: STUDY_LAYOUT.shelf.y - 20, w: STUDY_LAYOUT.shelf.w + 8, h: STUDY_LAYOUT.shelf.h + 22 }, p)) {
    return {
      kind: 'bookshelf',
      label: '翻翻书架与地球仪',
      point: nearestStudyStand(from, [STUDY_BOOKSHELF_STAND, { x: 64, y: 204 }]),
      promptX: STUDY_LAYOUT.shelf.x + STUDY_LAYOUT.shelf.w / 2,
      promptY: STUDY_LAYOUT.shelf.y + 42,
    }
  }

  // 3. 右侧复古挂钟与壁灯
  if (rectContains({ x: 252, y: 80, w: 34, h: 72 }, p)) {
    return {
      kind: 'clock',
      label: '查看今日自习钟',
      point: nearestStudyStand(from, [STUDY_CLOCK_STAND, { x: 258, y: 206 }]),
      promptX: STUDY_LAYOUT.clock.cx,
      promptY: STUDY_LAYOUT.clock.cy + 18,
    }
  }

  // 4. 书桌中央陶瓷花瓶与热茶区
  if (rectContains({ x: STUDY_LAYOUT.vase.x - 14, y: STUDY_LAYOUT.desk.y - 14, w: 28, h: 32 }, p)) {
    return {
      kind: 'tea',
      label: '喝口桌边热茶',
      point: STUDY_TEA_STAND,
      promptX: STUDY_LAYOUT.vase.x,
      promptY: STUDY_LAYOUT.desk.y - 16,
    }
  }

  // 5. 书桌与椅子区（点击后走到自己座位入座，坐着时可起身）
  if (rectContains({ x: STUDY_LAYOUT.desk.x - 2, y: STUDY_LAYOUT.desk.y - 10, w: STUDY_LAYOUT.desk.w + 4, h: 46 }, p)) {
    return {
      kind: 'seat',
      label: localPose === 'seated' ? '起身活动一下' : '坐回书桌前',
      point: myStand,
      promptX: mySeatX,
      promptY: STUDY_LAYOUT.actorY - 34,
    }
  }

  // 6. 右下角下楼木梯活板门
  if (rectContains(STUDY_STAIRS_RECT, p)) {
    return {
      kind: 'stairs',
      label: '下楼回客厅',
      point: STUDY_STAIRS_STAND,
      promptX: STUDY_STAIRS_STAND.x,
      promptY: STUDY_STAIRS_STAND.y - 26,
    }
  }

  return null
}

/** 漫步时查找角色身边最近的可交互热点（供 [E] / 空格 / 提示牌轻点触发）。 */
export function findNearbyStudyInteraction(
  pos: Point,
  account: StudyAccount,
  together: boolean,
): StudyInteraction | null {
  const mySeatX = STUDY_LAYOUT.seats[studySeatIndex(account)]
  const myStand = studySeatStand(account)
  let best: { item: StudyInteraction; dist: number } | null = null
  const consider = (item: StudyInteraction, dist: number, maxDist: number) => {
    if (dist > maxDist) return
    if (!best || dist < best.dist) best = { item, dist }
  }

  // 1. 自己的书桌座位
  consider(
    {
      kind: 'seat',
      label: '坐回书桌前',
      point: myStand,
      promptX: mySeatX,
      promptY: STUDY_LAYOUT.actorY - 30,
    },
    Math.hypot(pos.x - mySeatX, pos.y - 208),
    22,
  )

  // 2. 书桌正中热茶 / 花瓶
  consider(
    {
      kind: 'tea',
      label: '喝口桌边热茶',
      point: STUDY_TEA_STAND,
      promptX: STUDY_LAYOUT.vase.x,
      promptY: STUDY_LAYOUT.desk.y - 16,
    },
    Math.hypot(pos.x - STUDY_TEA_STAND.x, pos.y - STUDY_TEA_STAND.y),
    16,
  )

  // 3. 左侧橡木书柜 & 地球仪
  consider(
    {
      kind: 'bookshelf',
      label: '翻翻书架与地球仪',
      point: STUDY_BOOKSHELF_STAND,
      promptX: STUDY_LAYOUT.shelf.x + STUDY_LAYOUT.shelf.w / 2,
      promptY: STUDY_LAYOUT.shelf.y + 72,
    },
    Math.hypot(pos.x - STUDY_BOOKSHELF_STAND.x, pos.y - STUDY_BOOKSHELF_STAND.y),
    24,
  )

  // 4. 右侧挂钟与海景窗边
  consider(
    {
      kind: 'clock',
      label: '查看今日自习钟',
      point: STUDY_CLOCK_STAND,
      promptX: STUDY_LAYOUT.clock.cx,
      promptY: STUDY_LAYOUT.sconce.cy + 14,
    },
    Math.hypot(pos.x - STUDY_CLOCK_STAND.x, pos.y - STUDY_CLOCK_STAND.y),
    22,
  )

  // 5. 靠书桌外侧眺望海景窗 / 窗台小橘猫
  const windowSpot = pos.x < STUDY_LAYOUT.cx ? { x: 66, y: 196 } : { x: 254, y: 194 }
  consider(
    {
      kind: 'window',
      label: together ? '摸摸窗台小橘猫' : '远眺海景与灯塔',
      point: windowSpot,
      promptX: windowSpot.x,
      promptY: windowSpot.y - 30,
    },
    Math.hypot(pos.x - windowSpot.x, pos.y - windowSpot.y),
    14,
  )

  // 6. 右下角下楼木梯口
  consider(
    {
      kind: 'stairs',
      label: '下楼回客厅',
      point: STUDY_STAIRS_STAND,
      promptX: STUDY_STAIRS_STAND.x,
      promptY: STUDY_STAIRS_STAND.y - 24,
    },
    Math.hypot(pos.x - STUDY_STAIRS_STAND.x, pos.y - STUDY_STAIRS_STAND.y),
    20,
  )

  return best ? (best as { item: StudyInteraction; dist: number }).item : null
}
