import { HOME_DECOR_KEYS } from '../visual/artV2'
import type { DecorScene } from './fixtureCatalog'

export type DecorId = keyof typeof HOME_DECOR_KEYS
export type DecorSurface = 'floor' | 'rug' | 'wall' | 'desk'
export type ParcelBoxStyle = 'kraft_red' | 'pine_gold'

export interface DecorShadowSpec {
  kind: 'ellipse' | 'rect' | 'wall'
  ox: number
  oy: number
  w: number
  h: number
  alpha: number
}

export interface DecorSpec {
  id: DecorId
  name: string
  surface: DecorSurface
  scenes: readonly DecorScene[]
  textureKey: string
  previewUrl: string
  w: number
  h: number
  foot: { ox: number; oy: number; w: number; h: number }
  shadow: DecorShadowSpec
  glow?: { ox: number; oy: number; radius: number }
  desc: string
}

export interface HomePlacement {
  id?: number
  scene?: DecorScene
  item_id: DecorId
  x: number
  y: number
  flipped: boolean
  placed_by?: string
}

export interface PendingParcelSummary {
  id: number
  from_user: string
  to_user: string
  box_style: ParcelBoxStyle
  item_count: number
  created_at: string
}

export interface HomeParcelDetail extends PendingParcelSummary {
  card_title: string
  card_body: string
  items: { item_id: string; qty: number }[]
  signed_at: string | null
  signed_by: string
}

export interface KeepsakesData {
  bottles: { id: number; from_user: string; to_user: string; text: string; mood: string; created_at: string; read_at: string | null }[]
  bouquets: { id: number; from_user: string; to_user: string; flower_id: string; co_nurtured: boolean; message: string; created_at: string; opened_at: string | null }[]
  capsules: { id: number; tree_id: string; author: string; opened_by: string; note: string; attachment_id: string; created_at: string; opened_at: string | null }[]
}

export interface WarehousePayload {
  can_send_parcel: boolean
  inventory: Record<string, number>
  placements: HomePlacement[]
  placements_by_scene?: Record<DecorScene, HomePlacement[]>
  fixtures?: Record<DecorScene, Record<string, string>>
  parcels: HomeParcelDetail[]
  keepsakes: KeepsakesData
}

export const GRID_STEP = 8

export const DECOR_CATALOG: readonly DecorSpec[] = [
  {
    id: 'xmas_tree',
    name: '星光圣诞松树',
    surface: 'floor',
    scenes: ['home'],
    textureKey: HOME_DECOR_KEYS.xmas_tree,
    previewUrl: '/art-v2/home/decor-xmas-tree.png',
    w: 36, h: 52,
    foot: { ox: 6, oy: 40, w: 24, h: 11 },
    shadow: { kind: 'ellipse', ox: 3, oy: 44, w: 31, h: 9, alpha: 0.30 },
    glow: { ox: 18, oy: 20, radius: 44 },
    desc: '挂满红蓝彩球与暖光串灯的松树，夜晚亮起顶星暖芒。',
  },
  {
    id: 'gift_pile',
    name: '缎带礼盒堆',
    surface: 'floor',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.gift_pile,
    previewUrl: '/art-v2/home/decor-gift-pile.png',
    w: 28, h: 22,
    foot: { ox: 3, oy: 12, w: 22, h: 9 },
    shadow: { kind: 'rect', ox: 2, oy: 17, w: 25, h: 6, alpha: 0.28 },
    desc: '三只扎着蝴蝶结的节日礼盒，客厅与阁楼两侧都能摆。',
  },
  {
    id: 'reindeer_lamp',
    name: '暖光木雕驯鹿',
    surface: 'floor',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.reindeer_lamp,
    previewUrl: '/art-v2/home/decor-reindeer-lamp.png',
    w: 24, h: 28,
    foot: { ox: 5, oy: 18, w: 16, h: 9 },
    shadow: { kind: 'ellipse', ox: 5, oy: 23, w: 17, h: 5, alpha: 0.28 },
    glow: { ox: 5, oy: 16, radius: 26 },
    desc: '系着小红围巾的木雕驯鹿，胸前挂着一盏暖光小提灯。',
  },
  {
    id: 'nutcracker',
    name: '胡桃夹子卫兵',
    surface: 'floor',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.nutcracker,
    previewUrl: '/art-v2/home/decor-nutcracker.png',
    w: 16, h: 30,
    foot: { ox: 2, oy: 20, w: 12, h: 9 },
    shadow: { kind: 'ellipse', ox: 2, oy: 26, w: 13, h: 5, alpha: 0.28 },
    desc: '红军服高礼帽的木偶卫兵，守着暖炉或书柜都合适。',
  },
  {
    id: 'gingerbread_stand',
    name: '姜饼小屋茶几',
    surface: 'floor',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.gingerbread_stand,
    previewUrl: '/art-v2/home/decor-gingerbread-stand.png',
    w: 24, h: 28,
    foot: { ox: 3, oy: 19, w: 18, h: 8 },
    shadow: { kind: 'ellipse', ox: 3, oy: 24, w: 19, h: 5, alpha: 0.28 },
    glow: { ox: 12, oy: 14, radius: 22 },
    desc: '橡木小凳上的糖霜姜饼屋，窗里透出烘焙般的暖光。',
  },
  {
    id: 'snowglobe_stand',
    name: '雪花水晶球座',
    surface: 'floor',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.snowglobe_stand,
    previewUrl: '/art-v2/home/decor-snowglobe-stand.png',
    w: 18, h: 24,
    foot: { ox: 3, oy: 16, w: 12, h: 7 },
    shadow: { kind: 'ellipse', ox: 4, oy: 21, w: 11, h: 4, alpha: 0.27 },
    desc: '封存着迷你松树与小屋的水晶球，像把冬天藏进房间。',
  },
  {
    id: 'candy_cane_basket',
    name: '拐杖糖松枝篮',
    surface: 'floor',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.candy_cane_basket,
    previewUrl: '/art-v2/home/decor-candy-cane-basket.png',
    w: 20, h: 22,
    foot: { ox: 3, oy: 13, w: 14, h: 8 },
    shadow: { kind: 'ellipse', ox: 3, oy: 18, w: 15, h: 5, alpha: 0.28 },
    desc: '装满薄荷拐杖糖和冬青松枝的编织藤篮。',
  },
  {
    id: 'tartan_mat',
    name: '冬日格子门垫',
    surface: 'rug',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.tartan_mat,
    previewUrl: '/art-v2/home/decor-tartan-mat.png',
    w: 36, h: 20,
    foot: { ox: 2, oy: 2, w: 32, h: 16 },
    shadow: { kind: 'rect', ox: 3, oy: 3, w: 30, h: 16, alpha: 0.14 },
    desc: '红绿苏格兰格纹流苏织垫，平铺在地面不挡脚。',
  },
  {
    id: 'holly_wreath',
    name: '冬青铃铛花环',
    surface: 'wall',
    scenes: ['home', 'study'],
    textureKey: HOME_DECOR_KEYS.holly_wreath,
    previewUrl: '/art-v2/home/decor-holly-wreath.png',
    w: 22, h: 22,
    foot: { ox: 2, oy: 2, w: 18, h: 18 },
    shadow: { kind: 'wall', ox: 1, oy: 2, w: 22, h: 22, alpha: 0.22 },
    desc: '松枝红果与双铜铃编成的挂饰花环，客厅与阁楼侧墙都能挂。',
  },
  {
    id: 'stockings_garland',
    name: '壁炉圣诞袜挂饰',
    surface: 'wall',
    scenes: ['home'],
    textureKey: HOME_DECOR_KEYS.stockings_garland,
    previewUrl: '/art-v2/home/decor-stockings-garland.png',
    w: 46, h: 18,
    foot: { ox: 2, oy: 2, w: 42, h: 14 },
    shadow: { kind: 'wall', ox: 1, oy: 2, w: 46, h: 18, alpha: 0.24 },
    desc: '挂着三只针织圣诞袜的松枝花环，搭在壁炉台正合适。',
  },
  {
    id: 'desk_mini_tree',
    name: '迷你桌上松树',
    surface: 'desk',
    scenes: ['study'],
    textureKey: HOME_DECOR_KEYS.desk_mini_tree,
    previewUrl: '/art-v2/home/decor-desk-mini-tree.png',
    w: 14, h: 22,
    foot: { ox: 2, oy: 15, w: 10, h: 7 },
    shadow: { kind: 'ellipse', ox: 3, oy: 19, w: 8, h: 3, alpha: 0.22 },
    glow: { ox: 7, oy: 8, radius: 18 },
    desc: '陶土小盆里的迷你圣诞松树，摆在阁楼书桌角陪你们自习。',
  },
  {
    id: 'desk_candle',
    name: '肉桂双支烛台',
    surface: 'desk',
    scenes: ['study'],
    textureKey: HOME_DECOR_KEYS.desk_candle,
    previewUrl: '/art-v2/home/decor-desk-candle.png',
    w: 14, h: 16,
    foot: { ox: 1, oy: 10, w: 12, h: 6 },
    shadow: { kind: 'ellipse', ox: 2, oy: 13, w: 10, h: 3, alpha: 0.22 },
    glow: { ox: 7, oy: 4, radius: 18 },
    desc: '黄铜小碟上的红白香氛蜡烛与冬青叶，夜读时发着微暖烛光。',
  },
  {
    id: 'desk_musicbox',
    name: '雪屋八音盒',
    surface: 'desk',
    scenes: ['study'],
    textureKey: HOME_DECOR_KEYS.desk_musicbox,
    previewUrl: '/art-v2/home/decor-desk-musicbox.png',
    w: 16, h: 16,
    foot: { ox: 1, oy: 10, w: 14, h: 6 },
    shadow: { kind: 'rect', ox: 2, oy: 13, w: 12, h: 3, alpha: 0.22 },
    glow: { ox: 8, oy: 8, radius: 14 },
    desc: '核桃木底座上的雪顶小红屋八音盒，窗格透出柔和暖意。',
  },
  {
    id: 'desk_cocoa',
    name: '热可可棉花糖盘',
    surface: 'desk',
    scenes: ['study'],
    textureKey: HOME_DECOR_KEYS.desk_cocoa,
    previewUrl: '/art-v2/home/decor-desk-cocoa.png',
    w: 16, h: 14,
    foot: { ox: 1, oy: 8, w: 14, h: 6 },
    shadow: { kind: 'rect', ox: 2, oy: 11, w: 12, h: 3, alpha: 0.20 },
    desc: '两杯浮着白棉花糖的热可可，并肩学习歇息时一人一杯。',
  },
  {
    id: 'desk_anniv180_plush',
    name: '小熊与黑猫玩偶',
    surface: 'desk',
    scenes: ['study'],
    textureKey: HOME_DECOR_KEYS.desk_anniv180_plush,
    previewUrl: '/art-v2/home/decor-desk-anniv180-plush.png',
    w: 20, h: 18,
    foot: { ox: 2, oy: 11, w: 16, h: 7 },
    shadow: { kind: 'rect', ox: 2, oy: 14, w: 16, h: 3, alpha: 0.22 },
    desc: '180 天纪念限定：围巾小白熊与铃铛小黑猫依偎捧着红心，摆在阁楼书桌角陪你们并肩自习。',
  },
] as const

export const DECOR_BY_ID: Record<DecorId, DecorSpec> = Object.fromEntries(
  DECOR_CATALOG.map((item) => [item.id, item]),
) as Record<DecorId, DecorSpec>

const PROTECTED_ZONES: readonly { label: string; x: number; y: number; w: number; h: number }[] = [
  { label: '小屋大门通道', x: 246, y: 192, w: 52, h: 36 },
  { label: '阁楼木梯口', x: 110, y: 104, w: 26, h: 28 },
  { label: '沙发入座区', x: 128, y: 164, w: 76, h: 54 },
  { label: '衣帽架前', x: 258, y: 168, w: 42, h: 26 },
  { label: '共享储物箱', x: 22, y: 182, w: 38, h: 34 },
]

const STUDY_PROTECTED_FLOOR_ZONES: readonly { label: string; x: number; y: number; w: number; h: number }[] = [
  { label: '橡木书柜底座', x: 14, y: 178, w: 62, h: 12 },
  { label: '双人书桌与座椅区', x: 72, y: 160, w: 176, h: 58 },
  { label: '下楼木梯口', x: 260, y: 222, w: 48, h: 32 },
]

const STUDY_DESK_RESERVED_X: readonly { label: string; x0: number; x1: number }[] = [
  { label: '左侧台灯', x0: 85, x1: 99 },
  { label: '中央花瓶', x0: 155, x1: 165 },
  { label: '右侧台灯', x0: 221, x1: 235 },
]

export function snap8(v: number): number {
  return Math.round(v / GRID_STEP) * GRID_STEP
}

export function placementDepth(spec: DecorSpec, x: number, y: number, scene: DecorScene = 'home'): number {
  if (scene === 'study') {
    if (spec.surface === 'desk') return 7.4
    if (spec.surface === 'rug') return 1.5
    if (spec.surface === 'wall') return 2.8
    // 阁楼角色站立行走 depth 约为 14..18（seated 为 12），侧边落地小件位于 11..15 之间按 y 轻排序
    return 10 + (y + spec.h - 180) * 0.06
  }
  if (spec.surface === 'rug') return 4.5
  if (spec.surface === 'wall') {
    if (x < 112 && x + spec.w > 34 && y + spec.h > 40) return 117.6
    return 3.8
  }
  return y + spec.h
}

export function validatePlacementPos(
  spec: DecorSpec,
  x: number,
  y: number,
  scene: DecorScene = 'home',
): { ok: true } | { ok: false; reason: string } {
  if (!spec.scenes.includes(scene)) {
    return { ok: false, reason: '该装饰不适合摆放在当前房间' }
  }
  if (scene === 'study') {
    if (spec.surface === 'desk') {
      const bottom = y + spec.h
      if (x < 76 || x > 244 - spec.w || bottom < 156 || bottom > 174) {
        return { ok: false, reason: '请摆在双人书桌台面留白处' }
      }
      for (const z of STUDY_DESK_RESERVED_X) {
        if (x < z.x1 && x + spec.w > z.x0) {
          return { ok: false, reason: `不能挡住${z.label}` }
        }
      }
      return { ok: true }
    }
    if (spec.surface === 'wall') {
      if (x < 240 || x > 308 - spec.w || y < 112 || y > 176 - spec.h) {
        return { ok: false, reason: '请挂在阁楼右侧暖木墙面内' }
      }
      return { ok: true }
    }
    if (spec.surface === 'rug') {
      if (x < 16 || x > 304 - spec.w || y < 184 || y > 250 - spec.h) {
        return { ok: false, reason: '请平铺在阁楼地板内' }
      }
      return { ok: true }
    }
    const fx = x + spec.foot.ox
    const fy = y + spec.foot.oy
    if (x < 16 || x > 304 - spec.w || fy < 184 || fy + spec.foot.h > 252) {
      return { ok: false, reason: '超出阁楼两侧可摆放范围' }
    }
    for (const z of STUDY_PROTECTED_FLOOR_ZONES) {
      if (fx < z.x + z.w && fx + spec.foot.w > z.x && fy < z.y + z.h && fy + spec.foot.h > z.y) {
        return { ok: false, reason: `不能挡住${z.label}` }
      }
    }
    return { ok: true }
  }

  if (spec.surface === 'wall') {
    if (x < 20 || x > 300 - spec.w || y < 18 || y > 100 - spec.h) {
      return { ok: false, reason: '请挂在后墙范围内' }
    }
    return { ok: true }
  }
  if (spec.surface === 'rug') {
    if (x < 20 || x > 300 - spec.w || y < 104 || y > 226 - spec.h) {
      return { ok: false, reason: '请铺在客厅木地板内' }
    }
    return { ok: true }
  }
  const fx = x + spec.foot.ox
  const fy = y + spec.foot.oy
  if (x < 20 || x > 300 - spec.w || fy < 104 || fy + spec.foot.h > 226) {
    return { ok: false, reason: '超出客厅木地板范围' }
  }
  for (const z of PROTECTED_ZONES) {
    if (fx < z.x + z.w && fx + spec.foot.w > z.x && fy < z.y + z.h && fy + spec.foot.h > z.y) {
      return { ok: false, reason: `不能挡住${z.label}` }
    }
  }
  return { ok: true }
}
