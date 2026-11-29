import { homeWalkable, type HomeGeometry, type Point, type Rect } from '../../interior/navigation'
import type { RoomPose } from '../../seaside/types'
import { seasideLayout } from './seaside'

export type SeasideInteractionKind = 'seat' | 'lantern' | 'picnic' | 'shore' | 'shell' | 'exit'

export interface SeasideInteraction {
  kind: SeasideInteractionKind
  label: string
  point: Point
  promptX: number
  promptY: number
}

function rectContains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/**
 * 海边漫步几何（随视口逻辑宽高自适应）：
 * - 可走区域覆盖湿润海岸线下方至前景沙滩，避开左右高沙丘海草丛与海面；
 * - 中央木栈观海露台本体与两侧漂流木柱为碰撞体，露台四周皆可顺畅绕行。
 */
export function seasideGeometry(width: number, height: number): HomeGeometry {
  const layout = seasideLayout(width, height)
  const padX = Math.max(14, Math.min(34, Math.round(width * 0.06)))
  const minY = Math.min(layout.seatY + 6, layout.shore + 12)
  const maxY = Math.max(minY + 26, height - 18)
  const deckLeft = Math.max(padX + 8, layout.center - 56)
  const deckRight = Math.min(width - padX - 8, layout.center + 56)
  const deckW = Math.max(40, deckRight - deckLeft)
  const deckTop = Math.max(minY, layout.seatY - 10)
  const deckH = Math.max(12, Math.min(18, layout.seatY + 8 - deckTop))

  return {
    walkable: {
      x: padX,
      y: minY,
      w: Math.max(40, width - padX * 2),
      h: Math.max(26, maxY - minY),
    },
    walls: [],
    furniture: [
      // 中央雕花橡木观海露台（保留前方 seatY + 14 站立与通行空间）
      { x: deckLeft, y: deckTop, w: deckW, h: deckH },
    ],
  }
}

export function seasideExitAnchor(width: number, height: number): Point {
  const geom = seasideGeometry(width, height)
  const layout = seasideLayout(width, height)
  return {
    x: clamp(layout.center, geom.walkable.x + 12, geom.walkable.x + geom.walkable.w - 12),
    y: geom.walkable.y + geom.walkable.h - 4,
  }
}

export function clampSeasidePoint(width: number, height: number, p: Point): Point {
  const geom = seasideGeometry(width, height)
  return {
    x: clamp(p.x, geom.walkable.x + 6, geom.walkable.x + geom.walkable.w - 6),
    y: clamp(p.y, geom.walkable.y + 6, geom.walkable.y + geom.walkable.h - 2),
  }
}

/** 选出距离当前角色最近的合法沙滩站立点。 */
export function nearestSeasideStand(width: number, height: number, from: Point, candidates: readonly Point[]): Point {
  const geom = seasideGeometry(width, height)
  let best = clampSeasidePoint(width, height, candidates[0] ?? from)
  let bestDist = Infinity
  for (const raw of candidates) {
    const c = clampSeasidePoint(width, height, raw)
    if (!homeWalkable(geom, c.x, c.y)) continue
    const d = Math.hypot(c.x - from.x, c.y - from.y)
    if (d < bestDist) {
      bestDist = d
      best = c
    }
  }
  return best
}

function seatPromptLabel(pose: RoomPose | 'arriving', companionSeated: boolean): string {
  if (pose === 'leaning') return '坐好'
  if (pose === 'seated') return companionSeated ? '靠一会 · 观海坐垫' : '起身走走'
  return '坐下看海'
}

/** 点击海边画布坐标时，判定是否命中可交互景物（坐垫 / 马灯 / 热茶野餐篮 / 海星 / 湿沙岸边）。 */
export function hitSeasideObject(
  width: number,
  height: number,
  p: Point,
  from: Point,
  seat: 0 | 1,
  pose: RoomPose | 'arriving',
  companionSeated: boolean,
): SeasideInteraction | null {
  const layout = seasideLayout(width, height)
  const { center, seatY, shore, seats } = layout

  // 1. 中央观海坐垫与格纹毯
  if (rectContains({ x: center - 34, y: seatY - 14, w: 68, h: 26 }, p)) {
    const stand = nearestSeasideStand(width, height, from, [
      { x: seats[seat], y: layout.standingY },
      { x: center, y: layout.standingY },
    ])
    return {
      kind: 'seat',
      label: seatPromptLabel(pose, companionSeated),
      point: stand,
      promptX: seats[seat],
      promptY: seatY - 26,
    }
  }

  // 2. 左侧黄铜露营马灯
  const lanternX = center - 47
  const lanternY = seatY + 2
  if (rectContains({ x: lanternX - 11, y: lanternY - 18, w: 22, h: 24 }, p)) {
    const stand = nearestSeasideStand(width, height, from, [
      { x: lanternX - 2, y: seatY + 16 },
      { x: lanternX - 16, y: seatY + 6 },
      { x: center - 36, y: seatY + 16 },
    ])
    return {
      kind: 'lantern',
      label: '拨亮马灯 · 调景色时间',
      point: stand,
      promptX: lanternX,
      promptY: lanternY - 24,
    }
  }

  // 3. 右侧成对热茶杯 & 藤编野餐篮
  const picnicX = center + 44
  const picnicY = seatY + 1
  if (rectContains({ x: center + 29, y: seatY - 12, w: 30, h: 22 }, p)) {
    const stand = nearestSeasideStand(width, height, from, [
      { x: picnicX, y: seatY + 16 },
      { x: center + 64, y: seatY + 6 },
      { x: center + 34, y: seatY + 16 },
    ])
    return {
      kind: 'picnic',
      label: '热茶与野餐篮',
      point: stand,
      promptX: picnicX,
      promptY: picnicY - 22,
    }
  }

  // 4. 左侧沙滩小海星
  const starX = center - 74
  const starY = seatY + 18
  if (starX > 24 && Math.hypot(p.x - starX, p.y - starY) <= 13) {
    const stand = nearestSeasideStand(width, height, from, [
      { x: starX + 10, y: starY + 4 },
      { x: starX, y: starY + 10 },
      { x: starX - 10, y: starY + 4 },
    ])
    return {
      kind: 'shell',
      label: '拾起小海星看看',
      point: stand,
      promptX: starX,
      promptY: starY - 18,
    }
  }

  // 5. 湿沙岸边浪花带（点击岸线附近走去听浪）
  if (p.y >= shore - 8 && p.y <= shore + 14 && p.x >= 24 && p.x <= width - 24) {
    const shoreY = Math.min(seatY + 6, shore + 15)
    const targetX = Math.abs(p.x - center) < 62 ? (p.x < center ? center - 68 : center + 68) : p.x
    const stand = nearestSeasideStand(width, height, from, [
      { x: targetX, y: shoreY },
      { x: center - 68, y: shoreY },
      { x: center + 68, y: shoreY },
    ])
    return {
      kind: 'shore',
      label: '听听海浪声',
      point: stand,
      promptX: stand.x,
      promptY: stand.y - 24,
    }
  }

  return null
}

/** 站在沙滩漫步时，查找角色身旁最近的可交互景物（供 E / 空格 / 交互气泡触发）。 */
export function findNearbySeasideInteraction(
  width: number,
  height: number,
  pos: Point,
  seat: 0 | 1,
): SeasideInteraction | null {
  const layout = seasideLayout(width, height)
  const { center, seatY, shore, seats } = layout
  let best: { item: SeasideInteraction; dist: number } | null = null
  const consider = (item: SeasideInteraction, dist: number, maxDist: number) => {
    if (dist > maxDist) return
    if (!best || dist < best.dist) best = { item, dist }
  }

  // 1. 露台观海坐垫（刚起身站在 standingY 时恰好优先命中，保持 E/Space 坐下体感）
  const seatDx = Math.max(0, Math.abs(pos.x - center) - 24)
  const seatDy = Math.max(0, Math.abs(pos.y - (seatY + 10)) - 7)
  consider(
    {
      kind: 'seat',
      label: '坐下看海',
      point: { x: seats[seat], y: layout.standingY },
      promptX: seats[seat],
      promptY: seatY - 24,
    },
    Math.hypot(seatDx, seatDy),
    15,
  )

  // 2. 左侧黄铜露营马灯
  const lanternX = center - 47
  const lanternY = seatY + 8
  consider(
    {
      kind: 'lantern',
      label: '拨亮马灯 · 调景色时间',
      point: { x: lanternX, y: seatY + 15 },
      promptX: lanternX,
      promptY: seatY - 22,
    },
    Math.hypot(pos.x - lanternX, pos.y - lanternY),
    20,
  )

  // 3. 右侧热茶杯 & 野餐篮
  const picnicX = center + 44
  const picnicY = seatY + 8
  consider(
    {
      kind: 'picnic',
      label: '热茶与野餐篮',
      point: { x: picnicX, y: seatY + 15 },
      promptX: picnicX,
      promptY: seatY - 22,
    },
    Math.hypot(pos.x - picnicX, pos.y - picnicY),
    20,
  )

  // 4. 左侧沙滩小海星
  const starX = center - 74
  const starY = seatY + 18
  if (starX > 22) {
    consider(
      {
        kind: 'shell',
        label: '拾起小海星看看',
        point: { x: starX, y: starY },
        promptX: starX,
        promptY: starY - 20,
      },
      Math.hypot(pos.x - starX, pos.y - starY),
      18,
    )
  }

  // 5. 岸边湿沙踏浪区（需离露台两侧稍远，避免与露台交互冲突）
  const shoreY = Math.min(seatY + 6, shore + 14)
  if (Math.abs(pos.x - center) >= 60 && pos.y <= shoreY + 12) {
    consider(
      {
        kind: 'shore',
        label: '听听海浪声',
        point: { x: pos.x, y: shoreY },
        promptX: pos.x,
        promptY: pos.y - 26,
      },
      Math.max(0, pos.y - shoreY),
      12,
    )
  }

  // 6. 沙滩底部边缘回小岛沙径
  const exit = seasideExitAnchor(width, height)
  consider(
    {
      kind: 'exit',
      label: '沿沙径回小岛',
      point: exit,
      promptX: exit.x,
      promptY: exit.y - 24,
    },
    Math.hypot(pos.x - exit.x, pos.y - exit.y),
    16,
  )

  return best ? (best as { item: SeasideInteraction; dist: number }).item : null
}
