import { normalizeOutfit, type CharacterId, type OutfitId } from '../characters'

const PORTRAIT_URLS: Record<CharacterId, Record<OutfitId, string>> = {
  bear: {
    default: '/art-v2/characters/bear-idle-down.png',
    summer_cat: '/art-v2/characters/bear-summer_cat.png',
    winter: '/art-v2/characters/bear-winter.png',
    christmas: '/art-v2/characters/bear-christmas.png',
  },
  her: {
    default: '/art-v2/characters/her-idle-down.png',
    summer_cat: '/art-v2/characters/her-summer_cat.png',
    winter: '/art-v2/characters/her-winter.png',
    christmas: '/art-v2/characters/her-christmas.png',
  },
}

/** 与游戏共用 ART-02 + 阶段 3A 分层原生帧；头像支持实时随穿搭切换。 */
export function CharacterPortrait({
  character,
  outfit,
  size = 40,
}: {
  character: CharacterId
  outfit?: OutfitId | string | null
  size?: number
}) {
  const src = PORTRAIT_URLS[character][normalizeOutfit(outfit)]
  return (
    <img
      className="character-portrait"
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      style={{ imageRendering: 'pixelated', objectFit: 'contain' }}
    />
  )
}
