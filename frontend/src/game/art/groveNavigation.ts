import { homeWalkable, type HomeGeometry, type Point, type Rect } from '../../interior/navigation'
import type { RoomPose } from '../../seaside/types'

export type GroveInteractionKind = 'seat' | 'trunk' | 'tea' | 'lantern' | 'exit'

export interface GroveInteraction {
  kind: GroveInteractionKind
  label: string
  point: Point
  promptX: number
  promptY: number
}

export interface GroveLayout {
  center: number
  canopyBottom: number
  rootY: number
  seatY: number
  standingY: number
  seats: [number, number]
  leaningSeats: [number, number]
  singleLeaningSeats: [number, number]
  stumpX: number
  stumpY: number
  lanternX: number
  lanternY: number
}

function rectContains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/** 视口自适应的《古树荫下》核心布局：树干盘根居上方，树荫凉垫与步石草地居下。 */
export function groveLayout(width: number, height: number): GroveLayout {
  const portrait = height > width * 1.1
  const center = Math.round(width * 0.5)
  const canopyBottom = Math.round(height * (portrait ? 0.34 : 0.32))
  const rootY = portrait
    ? Math.min(Math.round(height * 0.56), Math.max(122, height - 154))
    : Math.round(height * 0.56)
  const seatY = rootY + 14
  const standingY = seatY + 18
  const stumpX = Math.max(28, center - (portrait ? 54 : 74))
  const stumpY = rootY + 26
  const lanternX = Math.min(width - 28, center + (portrait ? 52 : 68))
  const lanternY = rootY + 20
  return {
    center,
    canopyBottom,
    rootY,
    seatY,
    standingY,
    seats: [center - 13, center + 13],
    leaningSeats: [center - 8, center + 8],
    singleLeaningSeats: [center - 7, center + 7],
    stumpX,
    stumpY,
    lanternX,
    lanternY,
  }
}

/** 座位由房间分配，轻靠时双方贴近树根并肩坐下。 */
export function groveActorPosition(
  width: number,
  height: number,
  seat: 0 | 1,
  pose: 'arriving' | RoomPose,
  companionPose?: 'arriving' | RoomPose,
): Point {
  const layout = groveLayout(width, height)
  const xs =
    pose === 'leaning'
      ? companionPose && companionPose !== 'leaning'
        ? layout.singleLeaningSeats
        : layout.leaningSeats
      : layout.seats
  return {
    x: xs[seat],
    y: pose === 'seated' || pose === 'leaning' ? layout.seatY : layout.standingY,
  }
}

/** 可行走树荫草地边界与古树盘根、木桩茶座碰撞盒。 */
export function groveGeometry(width: number, height: number): HomeGeometry {
  const layout = groveLayout(width, height)
  const padX = Math.max(14, Math.min(34, Math.round(width * 0.06)))
  const minY = Math.max(layout.canopyBottom + 10, layout.rootY - 6)
  const maxY = Math.max(minY + 42, height - 18)
  const trunkW = Math.min(82, Math.max(54, Math.round(width * 0.24)))
  const trunkLeft = Math.round(layout.center - trunkW / 2)
  const trunkH = Math.max(16, layout.rootY + 8 - minY)

  const furniture: Rect[] = [
    // 百年古橡树树干与盘根本体（保留树根正前方 seatY 与 standingY 可顺畅靠近）
    { x: trunkLeft, y: minY, w: trunkW, h: trunkH },
    // 左侧树桩小茶座
    { x: layout.stumpX - 10, y: layout.stumpY - 8, w: 20, h: 14 },
  ]

  return {
    walkable: {
      x: padX,
      y: minY,
      w: Math.max(48, width - padX * 2),
      h: Math.max(42, maxY - minY),
    },
    walls: [],
    furniture,
  }
}

export function groveExitAnchor(width: number, height: number): Point {
  const geom = groveGeometry(width, height)
  const layout = groveLayout(width, height)
  return {
    x: clamp(layout.center, geom.walkable.x + 12, geom.walkable.x + geom.walkable.w - 12),
    y: geom.walkable.y + geom.walkable.h - 4,
  }
}

export function clampGrovePoint(width: number, height: number, p: Point): Point {
  const geom = groveGeometry(width, height)
  return {
    x: clamp(p.x, geom.walkable.x + 6, geom.walkable.x + geom.walkable.w - 6),
    y: clamp(p.y, geom.walkable.y + 6, geom.walkable.y + geom.walkable.h - 2),
  }
}

export function nearestGroveStand(
  width: number,
  height: number,
  from: Point,
  candidates: readonly Point[],
): Point {
  const geom = groveGeometry(width, height)
  let best = clampGrovePoint(width, height, candidates[0] ?? from)
  let bestDist = Infinity
  for (const raw of candidates) {
    const c = clampGrovePoint(width, height, raw)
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
  if (pose === 'seated') return companionSeated ? '靠一会 · 树荫凉垫' : '起身走走'
  return '坐下乘凉'
}

/** 点击《古树荫下》画布判定可交互景物。 */
export function hitGroveObject(
  width: number,
  height: number,
  p: Point,
  from: Point,
  seat: 0 | 1,
  pose: RoomPose | 'arriving',
  companionSeated: boolean,
): GroveInteraction | null {
  const layout = groveLayout(width, height)

  // 1. 树根前双人编织凉垫
  if (rectContains({ x: layout.center - 30, y: layout.seatY - 12, w: 60, h: 24 }, p)) {
    const stand = nearestGroveStand(width, height, from, [
      { x: layout.seats[seat], y: layout.standingY },
      { x: layout.center, y: layout.standingY },
    ])
    return {
      kind: 'seat',
      label: seatPromptLabel(pose, companionSeated),
      point: stand,
      promptX: layout.seats[seat],
      promptY: layout.seatY - 26,
    }
  }

  // 2. 百年古橡树树干
  if (rectContains({ x: layout.center - 40, y: layout.canopyBottom - 20, w: 80, h: layout.rootY - layout.canopyBottom + 24 }, p)) {
    const stand = nearestGroveStand(width, height, from, [
      { x: layout.center, y: layout.standingY },
      { x: layout.center - 48, y: layout.rootY + 14 },
      { x: layout.center + 48, y: layout.rootY + 14 },
    ])
    return {
      kind: 'trunk',
      label: '轻拍百年古树',
      point: stand,
      promptX: layout.center,
      promptY: layout.rootY - 18,
    }
  }

  // 3. 左侧树桩清茶
  if (rectContains({ x: layout.stumpX - 15, y: layout.stumpY - 16, w: 30, h: 26 }, p)) {
    const stand = nearestGroveStand(width, height, from, [
      { x: layout.stumpX + 16, y: layout.stumpY + 4 },
      { x: layout.stumpX, y: layout.stumpY + 15 },
      { x: layout.stumpX - 16, y: layout.stumpY + 4 },
    ])
    return {
      kind: 'tea',
      label: '树桩清茶',
      point: stand,
      promptX: layout.stumpX,
      promptY: layout.stumpY - 22,
    }
  }

  // 4. 右侧树根萤火玻璃罐灯
  if (rectContains({ x: layout.lanternX - 13, y: layout.lanternY - 16, w: 26, h: 26 }, p)) {
    const stand = nearestGroveStand(width, height, from, [
      { x: layout.lanternX - 14, y: layout.lanternY + 6 },
      { x: layout.lanternX, y: layout.lanternY + 14 },
      { x: layout.lanternX + 14, y: layout.lanternY + 6 },
    ])
    return {
      kind: 'lantern',
      label: '树根玻璃罐灯',
      point: stand,
      promptX: layout.lanternX,
      promptY: layout.lanternY - 20,
    }
  }

  return null
}

/** 自由漫步时检测角色身旁最近的可交互景物。 */
export function findNearbyGroveInteraction(
  width: number,
  height: number,
  pos: Point,
  seat: 0 | 1,
): GroveInteraction | null {
  const layout = groveLayout(width, height)
  let best: { item: GroveInteraction; dist: number } | null = null
  const consider = (item: GroveInteraction, dist: number, maxDist: number) => {
    if (dist > maxDist) return
    if (!best || dist < best.dist) best = { item, dist }
  }

  // 1. 树根前双人凉垫（刚进场站在 standingY 时优先命中，按 E 可直接坐下）
  const seatDx = Math.max(0, Math.abs(pos.x - layout.center) - 22)
  const seatDy = Math.max(0, Math.abs(pos.y - (layout.seatY + 12)) - 9)
  consider(
    {
      kind: 'seat',
      label: '坐下乘凉',
      point: { x: layout.seats[seat], y: layout.standingY },
      promptX: layout.seats[seat],
      promptY: layout.seatY - 24,
    },
    Math.hypot(seatDx, seatDy),
    15,
  )

  // 2. 左侧树桩清茶
  consider(
    {
      kind: 'tea',
      label: '树桩清茶',
      point: { x: layout.stumpX + 14, y: layout.stumpY + 4 },
      promptX: layout.stumpX,
      promptY: layout.stumpY - 22,
    },
    Math.hypot(pos.x - layout.stumpX, pos.y - layout.stumpY),
    22,
  )

  // 3. 右侧树根罐灯
  consider(
    {
      kind: 'lantern',
      label: '树根玻璃罐灯',
      point: { x: layout.lanternX - 12, y: layout.lanternY + 6 },
      promptX: layout.lanternX,
      promptY: layout.lanternY - 20,
    },
    Math.hypot(pos.x - layout.lanternX, pos.y - layout.lanternY),
    20,
  )

  // 4. 南部步石出口回主岛
  const exit = groveExitAnchor(width, height)
  consider(
    {
      kind: 'exit',
      label: '沿步石回小岛',
      point: exit,
      promptX: exit.x,
      promptY: exit.y - 24,
    },
    Math.hypot(pos.x - exit.x, pos.y - exit.y),
    16,
  )

  return best ? (best as { item: GroveInteraction; dist: number }).item : null
}
