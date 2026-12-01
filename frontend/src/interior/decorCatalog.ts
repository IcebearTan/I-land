import { HOME_DECOR_KEYS } from '../visual/artV2'

export type DecorId = keyof typeof HOME_DECOR_KEYS
export type DecorSurface = 'floor' | 'rug' | 'wall'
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
  items: { item_id: DecorId; qty: number }[]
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
  parcels: HomeParcelDetail[]
  keepsakes: KeepsakesData
}

export const GRID_STEP = 8

export const DECOR_CATALOG: readonly DecorSpec[] = [
  {
    id: 'xmas_tree',
    name: '星光圣诞松树',
    surface: 'floor',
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
    textureKey: HOME_DECOR_KEYS.gift_pile,
    previewUrl: '/art-v2/home/decor-gift-pile.png',
    w: 28, h: 22,
    foot: { ox: 3, oy: 12, w: 22, h: 9 },
    shadow: { kind: 'rect', ox: 2, oy: 17, w: 25, h: 6, alpha: 0.28 },
    desc: '三只扎着蝴蝶结的节日礼盒，摆在圣诞树旁正好。',
  },
  {
    id: 'reindeer_lamp',
    name: '暖光木雕驯鹿',
    surface: 'floor',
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
    textureKey: HOME_DECOR_KEYS.nutcracker,
    previewUrl: '/art-v2/home/decor-nutcracker.png',
    w: 16, h: 30,
    foot: { ox: 2, oy: 20, w: 12, h: 9 },
    shadow: { kind: 'ellipse', ox: 2, oy: 26, w: 13, h: 5, alpha: 0.28 },
    desc: '红军服高礼帽的木偶卫兵，帮你们守着客厅的暖炉。',
  },
  {
    id: 'gingerbread_stand',
    name: '姜饼小屋茶几',
    surface: 'floor',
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
    textureKey: HOME_DECOR_KEYS.snowglobe_stand,
    previewUrl: '/art-v2/home/decor-snowglobe-stand.png',
    w: 18, h: 24,
    foot: { ox: 3, oy: 16, w: 12, h: 7 },
    shadow: { kind: 'ellipse', ox: 4, oy: 21, w: 11, h: 4, alpha: 0.27 },
    desc: '封存着迷你松树与小屋的水晶球，像把冬天藏进客厅。',
  },
  {
    id: 'candy_cane_basket',
    name: '拐杖糖松枝篮',
    surface: 'floor',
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
    textureKey: HOME_DECOR_KEYS.holly_wreath,
    previewUrl: '/art-v2/home/decor-holly-wreath.png',
    w: 22, h: 22,
    foot: { ox: 2, oy: 2, w: 18, h: 18 },
    shadow: { kind: 'wall', ox: 1, oy: 2, w: 22, h: 22, alpha: 0.22 },
    desc: '松枝红果与双铜铃编成的挂饰花环，可挂后墙任意处。',
  },
  {
    id: 'stockings_garland',
    name: '壁炉圣诞袜挂饰',
    surface: 'wall',
    textureKey: HOME_DECOR_KEYS.stockings_garland,
    previewUrl: '/art-v2/home/decor-stockings-garland.png',
    w: 46, h: 18,
    foot: { ox: 2, oy: 2, w: 42, h: 14 },
    shadow: { kind: 'wall', ox: 1, oy: 2, w: 46, h: 18, alpha: 0.24 },
    desc: '挂着三只针织圣诞袜的松枝花环，搭在壁炉台正合适。',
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

export function snap8(v: number): number {
  return Math.round(v / GRID_STEP) * GRID_STEP
}

export function placementDepth(spec: DecorSpec, x: number, y: number): number {
  if (spec.surface === 'rug') return 4.5
  if (spec.surface === 'wall') {
    // 搭在壁炉台上的挂饰层级 117.6（在壁炉石台 117 前方、在走近壁炉人物 118+ 后方）
    if (x < 112 && x + spec.w > 34 && y + spec.h > 40) return 117.6
    return 3.8
  }
  return y + spec.h
}

export function validatePlacementPos(
  spec: DecorSpec,
  x: number,
  y: number,
): { ok: true } | { ok: false; reason: string } {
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
