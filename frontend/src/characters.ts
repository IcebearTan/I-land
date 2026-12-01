/** 两层共享的角色身份与衣橱穿搭元信息（实际精灵由分层 32×32 图集统一提供）。 */
export type CharacterId = 'bear' | 'her'
export type OutfitId = 'default' | 'summer_cat' | 'winter' | 'christmas'

export interface CharacterMeta {
  title: string
  description: string
}

export interface OutfitMeta {
  id: OutfitId
  name: string
  seasonTag: string
  bearDesc: string
  herDesc: string
}

export const OUTFIT_IDS: readonly OutfitId[] = ['default', 'summer_cat', 'winter', 'christmas']

export const OUTFIT_CATALOG: readonly OutfitMeta[] = [
  {
    id: 'default',
    name: '日常田园装',
    seasonTag: '四季',
    bearDesc: '经典清爽白熊，毛茸茸圆耳朵',
    herDesc: '奶油泡泡袖针织开衫与暖焦糖百褶裙',
  },
  {
    id: 'summer_cat',
    name: '夏日黑猫装',
    seasonTag: '夏日纪念',
    bearDesc: '浅草绿海岛小短袖，胸前暖黄小爪印',
    herDesc: '初登小岛的草绿黑猫短袖与复古牛仔裤',
  },
  {
    id: 'winter',
    name: '暖冬围巾大衣',
    seasonTag: '冬日',
    bearDesc: '暖驼色牛角扣冬外套配红金格纹厚围巾',
    herDesc: '燕麦色毛呢冬大衣、莓果红围巾与焦糖短靴',
  },
  {
    id: 'christmas',
    name: '圣诞欢聚毛衣',
    seasonTag: '圣诞限定',
    bearDesc: '暖红金星提花毛衣，耳间歪戴迷你圣诞帽',
    herDesc: '松针绿雪花毛衣、莓果毛边裙与冬青发夹',
  },
]

export function normalizeOutfit(value?: string | null): OutfitId {
  const low = (value ?? '').trim().toLowerCase()
  return (OUTFIT_IDS as readonly string[]).includes(low) ? (low as OutfitId) : 'default'
}

export function characterId(sprite: string, account = ''): CharacterId {
  return sprite === 'her' || (sprite !== 'bear' && account === 'her') ? 'her' : 'bear'
}

export const CHARACTERS: Record<CharacterId, CharacterMeta> = {
  bear: {
    title: '白熊',
    description: 'Ice Bear · 白毛圆耳',
  },
  her: {
    title: '黑发岛民',
    description: '暖栗法式微卷长发 · 温柔杏眼',
  },
}
