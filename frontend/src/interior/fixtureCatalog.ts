/** 双人小屋（1F 客厅 + 2F 阁楼）固定大件家具与桌面装备换款目录。 */

export type DecorScene = 'home' | 'study'

export interface FixtureSlotSpec {
  scene: DecorScene
  slot: string
  name: string
  classicName: string
  classicPreviewUrl: string
}

export interface FixtureStyleSpec {
  item_id: string
  style_id: string
  scene: DecorScene
  slots: readonly string[]
  name: string
  theme: string
  previewUrl: string
  desc: string
}

export const FIXTURE_SLOTS: readonly FixtureSlotSpec[] = [
  {
    scene: 'home',
    slot: 'sofa',
    name: '客厅沙发',
    classicName: '经典陶土沙发',
    classicPreviewUrl: '/art-v2/home/sofa-base-day.png',
  },
  {
    scene: 'home',
    slot: 'fireplace',
    name: '客厅壁炉',
    classicName: '经典石砌壁炉',
    classicPreviewUrl: '/art-v2/home/fireplace-day.png',
  },
  {
    scene: 'home',
    slot: 'tv',
    name: '电视机柜',
    classicName: '经典橡木电视柜',
    classicPreviewUrl: '/art-v2/home/tv-case-day.png',
  },
  {
    scene: 'home',
    slot: 'rug',
    name: '客厅地毯',
    classicName: '经典奶油地毯',
    classicPreviewUrl: '/art-v2/home/rug-day.png',
  },
  {
    scene: 'study',
    slot: 'desk',
    name: '双人书桌',
    classicName: '经典暖橡木书桌',
    classicPreviewUrl: '/art-v2/study/study-desk.png',
  },
  {
    scene: 'study',
    slot: 'chair',
    name: '双人椅子',
    classicName: '经典木格椅',
    classicPreviewUrl: '/art-v2/study/study-desk.png',
  },
  {
    scene: 'study',
    slot: 'rug',
    name: '阁楼地毯',
    classicName: '经典复古织毯',
    classicPreviewUrl: '/art-v2/study/study-rug.png',
  },
  {
    scene: 'study',
    slot: 'desk_gear_bear',
    name: '小熊桌面',
    classicName: '精装书本',
    classicPreviewUrl: '/art-v2/study/study-desk.png',
  },
  {
    scene: 'study',
    slot: 'desk_gear_her',
    name: '她的桌面',
    classicName: '精装书本',
    classicPreviewUrl: '/art-v2/study/study-desk.png',
  },
] as const

export const FIXTURE_STYLES: readonly FixtureStyleSpec[] = [
  {
    item_id: 'fixture_home_sofa_winter',
    style_id: 'winter_hearth',
    scene: 'home',
    slots: ['sofa'],
    name: '暖冬绒红沙发',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/home/sofa-base-winter-hearth.png',
    desc: '绯红拉扣天鹅绒靠背配羊羔绒软垫，扶手搭着苏格兰格纹毛毯。',
  },
  {
    item_id: 'fixture_home_fireplace_winter',
    style_id: 'winter_hearth',
    scene: 'home',
    slots: ['fireplace'],
    name: '暖冬红砖壁炉',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/home/fireplace-winter-hearth.png',
    desc: '暖红陶砖配奶油拱石，炉架挂着松枝花环、三支蜡烛与雪山小画。',
  },
  {
    item_id: 'fixture_home_tv_winter',
    style_id: 'winter_hearth',
    scene: 'home',
    slots: ['tv'],
    name: '奶油松绿电视柜',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/home/tv-case-winter-hearth.png',
    desc: '奶油胡桃木复古电视机配松绿双抽屉矮柜，顶角点缀冬青蝴蝶结。',
  },
  {
    item_id: 'fixture_home_rug_winter',
    style_id: 'winter_hearth',
    scene: 'home',
    slots: ['rug'],
    name: '圣诞格纹羊毛毯',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/home/rug-winter-hearth.png',
    desc: '松林绿与暖绯红双边镶框，中间织着冬日星芒的厚实羊毛地毯。',
  },
  {
    item_id: 'fixture_study_desk_winter',
    style_id: 'winter_hearth',
    scene: 'study',
    slots: ['desk'],
    name: '奶油松木双人书桌',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/study/study-desk-winter-hearth.png',
    desc: '蜜色厚实松木台面配奶油白柜体与森林绿抽屉，桌沿点缀精致冬青枝。',
  },
  {
    item_id: 'fixture_study_chair_winter',
    style_id: 'winter_hearth',
    scene: 'study',
    slots: ['chair'],
    name: '绯红绒垫书桌椅',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/study/study-chair-front-winter-hearth.png',
    desc: '奶油实木椅架配暖绯红软垫，椅背系着一枚小小松绿蝴蝶结。',
  },
  {
    item_id: 'fixture_study_rug_winter',
    style_id: 'winter_hearth',
    scene: 'study',
    slots: ['rug'],
    name: '雪花编织阁楼大毯',
    theme: '暖冬壁炉',
    previewUrl: '/art-v2/study/study-rug-winter-hearth.png',
    desc: '铺满阁楼地面的奶油羊绒雪花大毯，陪你们暖暖和和并肩自习。',
  },
  {
    item_id: 'fixture_study_laptop',
    style_id: 'laptop',
    scene: 'study',
    slots: ['desk_gear_bear', 'desk_gear_her'],
    name: '像素笔记本电脑',
    theme: '书房装备',
    previewUrl: '/art-v2/study/study-laptop-open-0.png',
    desc: '解锁阁楼双人书桌「精装书本 ↔ 笔记本电脑」独立切换，专注时亮屏打字。',
  },
] as const

export const FIXTURE_ITEM_BY_ID: Record<string, FixtureStyleSpec> = Object.fromEntries(
  FIXTURE_STYLES.map((item) => [item.item_id, item]),
)

export function defaultFixturesForScene(scene: DecorScene): Record<string, string> {
  const out: Record<string, string> = {}
  for (const s of FIXTURE_SLOTS) {
    if (s.scene === scene) out[s.slot] = 'classic'
  }
  return out
}

export function fixtureStylesForSlot(scene: DecorScene, slot: string): FixtureStyleSpec[] {
  return FIXTURE_STYLES.filter((s) => s.scene === scene && s.slots.includes(slot))
}
