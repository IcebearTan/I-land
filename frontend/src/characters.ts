/** 两层共享的角色身份元信息（实际精灵由 ART-02 characters-atlas.png 32×32 统一提供）。 */
export type CharacterId = 'bear' | 'her'

export interface CharacterMeta {
  title: string
  description: string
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
    description: '黑发齐刘海 · 圆框眼镜 · 草绿黑猫上衣',
  },
}
