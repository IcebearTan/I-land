import type Phaser from 'phaser'
import { normalizeOutfit, type CharacterId, type OutfitId } from '../characters'

/** ART-02 + 阶段 3A 分层换装图集：所有穿搭与姿势共用脚锚 (16, 29)，画布尺寸不作为碰撞尺寸。 */
export const CHARACTER_ATLAS = 'art-v2-characters'
export const CHARACTER_ATLAS_BY_OUTFIT: Record<OutfitId, string> = {
  default: CHARACTER_ATLAS,
  summer_cat: 'art-v2-characters-summer-cat',
  winter: 'art-v2-characters-winter',
  christmas: 'art-v2-characters-christmas',
}
export function characterAtlasKey(outfit?: string | null): string {
  return CHARACTER_ATLAS_BY_OUTFIT[normalizeOutfit(outfit)]
}
export const HOME_ATLAS = 'art-v2-home'
export const ANCIENT_OAK_TRUNK_KEY = 'ancient-oak-trunk-v2'
export const ANCIENT_OAK_CANOPY_KEY = 'ancient-oak-canopy-v2'

/** 阶段二 · 主岛 18 棵普通橡树 / 橄榄树 64x72 同画布双层 16-bit PNG（树根落土 y=67，树冠枢轴 y=44）。 */
export const ISLAND_TREE_KEYS = {
  oak: { trunk: 'oak-trunk-v5', canopy: 'oak-canopy-v5' },
  olive: { trunk: 'olive-trunk-v5', canopy: 'olive-canopy-v5' },
} as const
export const ISLAND_TREE_META = {
  width: 64,
  height: 72,
  trunkAnchorY: 67,
  canopyPivotY: 44,
} as const

/** 阶段二 · 主岛 8 件签名道具 16-bit PNG。 */
export const PROP_KEYS = {
  mailbox: 'prop-mailbox-v4',
  mailboxUnread: 'prop-mailbox-unread-v4',
  bench: 'prop-bench-v4',
  lantern: 'prop-lantern-v4',
  bottle: 'prop-bottle-v4',
  seasideWaymark: 'prop-seaside-waymark-v4',
  seasideCushion: 'prop-seaside-cushion-v4',
  seasideShell: 'prop-seaside-shell-v4',
} as const

/** 阶段二 · 《古树荫下》双层古树特写 + 编织野餐地毯 + 树桩茶座 + 玻璃罐灯。 */
export const GROVE_ART_KEYS = {
  trunk: 'grove-oak-trunk-v2',
  canopy: 'grove-oak-canopy-v2',
  mat: 'grove-mat-v2',
  teaStump: 'grove-tea-stump-v2',
  jarLantern: 'grove-jar-lantern-v2',
} as const

/** 阶段二 · 登录页 16-bit 暖阳与三款 1:1 像素云。 */
export const LOGIN_ART_KEYS = {
  sun: 'login-sun-v2',
  cloudBig: 'login-cloud-big-v2',
  cloudMed: 'login-cloud-med-v2',
  cloudSmall: 'login-cloud-small-v2',
} as const

/** 阶段 2.5B · 看海场景 12 件 16-bit PNG 营地与海岸精灵（零焊死沙草）。 */
export const SEASIDE_ART_KEYS = {
  deck: 'seaside-deck-v2',
  post: 'seaside-post-v2',
  lanternDay: 'seaside-lantern-day-v2',
  lanternLit: 'seaside-lantern-lit-v2',
  cups: 'seaside-cups-v2',
  basket: 'seaside-basket-v2',
  starfish: 'seaside-starfish-v2',
  shell: 'seaside-shell-v2',
  pebble: 'seaside-pebble-v2',
  reed: 'seaside-reed-v2',
  reedSmall: 'seaside-reed-small-v2',
  moon: 'seaside-moon-v2',
} as const

/** 阶段 2.5C + 3A + 3B · 客厅独立灯饰、家具、玄关衣帽架、共享储物箱与圣诞快递盒 16-bit PNG 资产。 */
export const HOME_PROP_KEYS = {
  wallCalendar: 'home-wall-calendar-v2',
  atticLadder: 'home-attic-ladder-v2',
  wallSconce: 'home-wall-sconce-v2',
  tableCandle: 'home-table-candle-v2',
  fairyString: 'home-fairy-string-v2',
  wardrobe: 'home-wardrobe-v2',
  warehouseChest: 'home-warehouse-chest-v3b',
  parcelKraftRed: 'home-parcel-kraft-red-v3b',
  parcelPineGold: 'home-parcel-pine-gold-v3b',
  anniv180Cake0: 'home-anniv180-cake-0-v3j',
  anniv180Cake1: 'home-anniv180-cake-1-v3j',
} as const

/** 阶段 3B + 3F + 3J · 客厅与阁楼自由摆放装饰 16-bit PNG 资产（15 款）。 */
export const HOME_DECOR_KEYS = {
  xmas_tree: 'home-decor-xmas-tree-v3b',
  gift_pile: 'home-decor-gift-pile-v3b',
  reindeer_lamp: 'home-decor-reindeer-lamp-v3b',
  nutcracker: 'home-decor-nutcracker-v3b',
  gingerbread_stand: 'home-decor-gingerbread-stand-v3b',
  snowglobe_stand: 'home-decor-snowglobe-stand-v3b',
  candy_cane_basket: 'home-decor-candy-cane-basket-v3b',
  tartan_mat: 'home-decor-tartan-mat-v3b',
  holly_wreath: 'home-decor-holly-wreath-v3b',
  stockings_garland: 'home-decor-stockings-garland-v3b',
  desk_mini_tree: 'home-decor-desk-mini-tree-v3f',
  desk_candle: 'home-decor-desk-candle-v3f',
  desk_musicbox: 'home-decor-desk-musicbox-v3f',
  desk_cocoa: 'home-decor-desk-cocoa-v3f',
  desk_anniv180_plush: 'home-decor-desk-anniv180-plush-v3j',
} as const

/** 阶段 3F · 双人小屋（1F 客厅 + 2F 阁楼）暖冬壁炉绒红大件换款与笔记本电脑 16-bit PNG。 */
export const FIXTURE_ART_KEYS = {
  homeSofaBaseWinter: 'fixture-home-sofa-base-winter-v3f',
  homeSofaFrontWinter: 'fixture-home-sofa-front-winter-v3f',
  homeRugWinter: 'fixture-home-rug-winter-v3f',
  homeFireplaceWinter: 'fixture-home-fireplace-winter-v3f',
  homeTvWinter: 'fixture-home-tv-winter-v3f',
  studyDeskWinter: 'fixture-study-desk-winter-v3f',
  studyChairEmptyWinter: 'fixture-study-chair-empty-winter-v3f',
  studyChairFrontWinter: 'fixture-study-chair-front-winter-v3f',
  studyRugWinter: 'fixture-study-rug-winter-v3f',
  studyLaptopClosed: 'fixture-study-laptop-closed-v3f',
  studyLaptopOpen0: 'fixture-study-laptop-open-0-v3f',
  studyLaptopOpen1: 'fixture-study-laptop-open-1-v3f',
} as const

/** 阶段 3C · 凛冬初雪主岛 10 件 16-bit 覆雪精灵 PNG（古树/树木/建筑/花棚/户外道具）。 */
export const WINTER_ISLAND_KEYS = {
  ancientOakTrunk: 'winter-ancient-oak-trunk-v3c',
  ancientOakCanopy: 'winter-ancient-oak-canopy-v3c',
  oakCanopy: 'winter-oak-canopy-v3c',
  oliveCanopy: 'winter-olive-canopy-v3c',
  cottage: 'winter-cottage-v3c',
  lighthouse: 'winter-lighthouse-v3c',
  gardenArch: 'winter-garden-arch-v3c',
  mailbox: 'winter-mailbox-v3c',
  bench: 'winter-bench-v3c',
  lantern: 'winter-lantern-v3c',
  anniv180Banner: 'winter-anniv180-banner-v3j',
} as const

/** 阶段 3D · 建筑小矮人圣诞装修队 24 帧图集 + 18 件独立圣诞彩灯、环岛温润提灯与节日布景 PNG。 */
export const DECORATOR_CREW_ATLAS = 'art-v2-decorator-crew-v3d'
export const XMAS_ISLAND_KEYS = {
  snowmanPrep: 'xmas-snowman-prep-v3d',
  snowmanFull: 'xmas-snowman-full-v3d',
  ladder: 'xmas-ladder-v3d',
  decorCrate: 'xmas-decor-crate-v3d',
  outdoorTree: 'xmas-outdoor-tree-v3d',
  doorWreath: 'xmas-door-wreath-v3d',
  lampBow: 'xmas-lamp-bow-v3d',
  pierPost: 'xmas-pier-post-v3d',
  giftSled: 'xmas-gift-sled-v3d',
  oakStar: 'xmas-oak-star-v3d',
  eavesGarlandFull: 'xmas-eaves-garland-full-v3d',
  eavesGarlandPrep: 'xmas-eaves-garland-prep-v3d',
  gableGarland: 'xmas-gable-garland-v3d',
  archGarland: 'xmas-arch-garland-v3d',
  towerGarland: 'xmas-tower-garland-v3d',
  shoreLantern: 'xmas-shore-lantern-v3d',
  snowLantern: 'xmas-snow-lantern-v3d',
  hollyBush: 'xmas-holly-bush-v3d',
} as const

/** 阶段 3E · 六大子场景凛冬与圣诞协同 11 件 16-bit PNG（古树/海边/花圃/星光阁楼）。 */
export const WINTER_SUBSCENE_KEYS = {
  groveOakTrunk: 'winter-grove-oak-trunk-v3e',
  groveOakCanopy: 'winter-grove-oak-canopy-v3e',
  groveMat: 'winter-grove-mat-v3e',
  groveStarOrnament: 'xmas-grove-star-ornament-v3e',
  seasideDeck: 'winter-seaside-deck-v3e',
  seasideReed: 'winter-seaside-reed-v3e',
  seasideReedSmall: 'winter-seaside-reed-small-v3e',
  gardenPergola: 'winter-garden-pergola-v3e',
  gardenPergolaGarland: 'xmas-garden-pergola-garland-v3e',
  gardenHydrangea: 'winter-garden-hydrangea-v3e',
  studyWindowGarland: 'xmas-study-window-garland-v3e',
} as const

/** 阶段 2.5D + 3I · 海风花圃 16-bit 纤细花卉与双帧蝴蝶图集（74 帧）+ 冬季 8 款作物独立图集（64 帧）+ 9 件独立园艺道具。 */
export const GARDEN_FLOWERS_ATLAS = 'art-v2-garden-flowers'
export const GARDEN_WINTER_FLOWERS_ATLAS = 'art-v2-garden-winter-flowers'
export const GARDEN_ART_KEYS = {
  pergola: 'garden-pergola-v2',
  workbench: 'garden-workbench-v2',
  bouquetTable: 'garden-bouquet-table-v2',
  basketRibbon: 'garden-basket-ribbon-v2',
  pots: 'garden-pots-v2',
  barrel: 'garden-barrel-v2',
  hydrangeaBlue: 'garden-hydrangea-blue-v2',
  hydrangeaPink: 'garden-hydrangea-pink-v2',
  hydrangeaCream: 'garden-hydrangea-cream-v2',
} as const

/** 阶段 2.5E · 二楼星光阁楼书房 6 件雕花暖橡木大件 PNG + 20 帧动态道具状态图集（壁灯复用 1F HOME_PROP_KEYS.wallSconce）。 */
export const STUDY_PROPS_ATLAS = 'art-v2-study-props'
export const STUDY_ART_KEYS = {
  rug: 'study-rug-v2',
  hatch: 'study-hatch-v2',
  bookshelf: 'study-bookshelf-v2',
  clock: 'study-clock-v2',
  desk: 'study-desk-v2',
  windowFrame: 'study-window-frame-v2',
} as const

export const CHARACTER_ORIGIN = { x: .5, y: 29 / 32 } as const
export const CHARACTER_FOOT = { width: 8, height: 4, offsetX: 12, offsetY: 25 } as const
export type Facing = 'down' | 'up' | 'left' | 'right'

/**
 * Directional facing selector with hysteresis:
 * Prevents rapid jitter when walking diagonally (45 deg) with keyboard or touch D-Pad.
 */
export function pickFacing(current: Facing, dx: number, dy: number): Facing {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (ax < 1e-4 && ay < 1e-4) return current
  // Keep current horizontal/vertical axis if it still contributes meaningfully in the same sign
  if ((current === 'left' && dx < 0) || (current === 'right' && dx > 0)) {
    if (ax >= ay * 0.72) return current
  }
  if ((current === 'up' && dy < 0) || (current === 'down' && dy > 0)) {
    if (ay >= ax * 0.72) return current
  }
  if (ax > ay) return dx < 0 ? 'left' : 'right'
  return dy < 0 ? 'up' : 'down'
}

export function actorFrame(account: CharacterId, facing: Facing, moving = false, timeMs = 0): string {
  return moving ? `${account}-walk-${facing}-${Math.floor(timeMs / (1000 / 8.5)) % 4}` : `${account}-idle-${facing}`
}

export function preloadArtV2(scene: Phaser.Scene): void {
  scene.load.atlas(CHARACTER_ATLAS_BY_OUTFIT.default, '/art-v2/characters-atlas.png', '/art-v2/characters-atlas.json')
  scene.load.atlas(CHARACTER_ATLAS_BY_OUTFIT.summer_cat, '/art-v2/characters-summer-cat-atlas.png', '/art-v2/characters-atlas.json')
  scene.load.atlas(CHARACTER_ATLAS_BY_OUTFIT.winter, '/art-v2/characters-winter-atlas.png', '/art-v2/characters-atlas.json')
  scene.load.atlas(CHARACTER_ATLAS_BY_OUTFIT.christmas, '/art-v2/characters-christmas-atlas.png', '/art-v2/characters-atlas.json')
  scene.load.atlas(HOME_ATLAS, '/art-v2/home-atlas.png', '/art-v2/home-atlas.json')
  scene.load.image(ANCIENT_OAK_TRUNK_KEY, '/art-v2/ancient-oak-trunk.png')
  scene.load.image(ANCIENT_OAK_CANOPY_KEY, '/art-v2/ancient-oak-canopy.png')

  // Phase 2 · Main island regular oak & olive trees (64x72 paired layers, zero baked ground grass)
  scene.load.image(ISLAND_TREE_KEYS.oak.trunk, '/art-v2/trees/oak-trunk.png')
  scene.load.image(ISLAND_TREE_KEYS.oak.canopy, '/art-v2/trees/oak-canopy.png')
  scene.load.image(ISLAND_TREE_KEYS.olive.trunk, '/art-v2/trees/olive-trunk.png')
  scene.load.image(ISLAND_TREE_KEYS.olive.canopy, '/art-v2/trees/olive-canopy.png')

  // Phase 2 · Main island signature props (8 crisp 16-bit PNGs)
  scene.load.image(PROP_KEYS.mailbox, '/art-v2/props/mailbox.png')
  scene.load.image(PROP_KEYS.mailboxUnread, '/art-v2/props/mailbox-unread.png')
  scene.load.image(PROP_KEYS.bench, '/art-v2/props/bench.png')
  scene.load.image(PROP_KEYS.lantern, '/art-v2/props/lantern.png')
  scene.load.image(PROP_KEYS.bottle, '/art-v2/props/bottle.png')
  scene.load.image(PROP_KEYS.seasideWaymark, '/art-v2/props/seaside-waymark.png')
  scene.load.image(PROP_KEYS.seasideCushion, '/art-v2/props/seaside-cushion.png')
  scene.load.image(PROP_KEYS.seasideShell, '/art-v2/props/seaside-shell.png')

  // Phase 2 · GroveScene close-up ancient oak, woven picnic mat, tea stump & jar lantern
  scene.load.image(GROVE_ART_KEYS.trunk, '/art-v2/grove/grove-oak-trunk.png')
  scene.load.image(GROVE_ART_KEYS.canopy, '/art-v2/grove/grove-oak-canopy.png')
  scene.load.image(GROVE_ART_KEYS.mat, '/art-v2/grove/grove-mat.png')
  scene.load.image(GROVE_ART_KEYS.teaStump, '/art-v2/grove/grove-tea-stump.png')
  scene.load.image(GROVE_ART_KEYS.jarLantern, '/art-v2/grove/grove-jar-lantern.png')

  // Phase 2 · LoginScene warm pixel sun & 3 fluffy 1:1 clouds
  scene.load.image(LOGIN_ART_KEYS.sun, '/art-v2/login/sun.png')
  scene.load.image(LOGIN_ART_KEYS.cloudBig, '/art-v2/login/cloud-big.png')
  scene.load.image(LOGIN_ART_KEYS.cloudMed, '/art-v2/login/cloud-med.png')
  scene.load.image(LOGIN_ART_KEYS.cloudSmall, '/art-v2/login/cloud-small.png')

  // Phase 2.5B · SeasideScene 16-bit carved-oak deck, brass lantern, cups, basket & coastal props
  scene.load.image(SEASIDE_ART_KEYS.deck, '/art-v2/seaside/seaside-deck.png')
  scene.load.image(SEASIDE_ART_KEYS.post, '/art-v2/seaside/seaside-post.png')
  scene.load.image(SEASIDE_ART_KEYS.lanternDay, '/art-v2/seaside/seaside-lantern-day.png')
  scene.load.image(SEASIDE_ART_KEYS.lanternLit, '/art-v2/seaside/seaside-lantern-lit.png')
  scene.load.image(SEASIDE_ART_KEYS.cups, '/art-v2/seaside/seaside-cups.png')
  scene.load.image(SEASIDE_ART_KEYS.basket, '/art-v2/seaside/seaside-basket.png')
  scene.load.image(SEASIDE_ART_KEYS.starfish, '/art-v2/seaside/seaside-starfish.png')
  scene.load.image(SEASIDE_ART_KEYS.shell, '/art-v2/seaside/seaside-shell.png')
  scene.load.image(SEASIDE_ART_KEYS.pebble, '/art-v2/seaside/seaside-pebble.png')
  scene.load.image(SEASIDE_ART_KEYS.reed, '/art-v2/seaside/seaside-reed.png')
  scene.load.image(SEASIDE_ART_KEYS.reedSmall, '/art-v2/seaside/seaside-reed-small.png')
  scene.load.image(SEASIDE_ART_KEYS.moon, '/art-v2/seaside/seaside-moon.png')

  // Phase 2.5C · InteriorScene 5 carved-oak & forged-brass 16-bit PNG fixtures
  scene.load.image(HOME_PROP_KEYS.wallCalendar, '/art-v2/home/wall-calendar.png')
  scene.load.image(HOME_PROP_KEYS.atticLadder, '/art-v2/home/attic-ladder.png')
  scene.load.image(HOME_PROP_KEYS.wallSconce, '/art-v2/home/wall-sconce.png')
  scene.load.image(HOME_PROP_KEYS.tableCandle, '/art-v2/home/table-candle.png')
  scene.load.image(HOME_PROP_KEYS.fairyString, '/art-v2/home/fairy-string.png')
  scene.load.image(HOME_PROP_KEYS.wardrobe, '/art-v2/home/home-wardrobe.png')
  scene.load.image(HOME_PROP_KEYS.warehouseChest, '/art-v2/home/home-warehouse-chest.png')
  scene.load.image(HOME_PROP_KEYS.parcelKraftRed, '/art-v2/home/parcel-kraft-red.png')
  scene.load.image(HOME_PROP_KEYS.parcelPineGold, '/art-v2/home/parcel-pine-gold.png')
  scene.load.image(HOME_PROP_KEYS.anniv180Cake0, '/art-v2/home/anniv180-cake-0.png')
  scene.load.image(HOME_PROP_KEYS.anniv180Cake1, '/art-v2/home/anniv180-cake-1.png')

  // Phase 3B · 10 Christmas living room decor PNGs
  scene.load.image(HOME_DECOR_KEYS.xmas_tree, '/art-v2/home/decor-xmas-tree.png')
  scene.load.image(HOME_DECOR_KEYS.gift_pile, '/art-v2/home/decor-gift-pile.png')
  scene.load.image(HOME_DECOR_KEYS.reindeer_lamp, '/art-v2/home/decor-reindeer-lamp.png')
  scene.load.image(HOME_DECOR_KEYS.nutcracker, '/art-v2/home/decor-nutcracker.png')
  scene.load.image(HOME_DECOR_KEYS.gingerbread_stand, '/art-v2/home/decor-gingerbread-stand.png')
  scene.load.image(HOME_DECOR_KEYS.snowglobe_stand, '/art-v2/home/decor-snowglobe-stand.png')
  scene.load.image(HOME_DECOR_KEYS.candy_cane_basket, '/art-v2/home/decor-candy-cane-basket.png')
  scene.load.image(HOME_DECOR_KEYS.tartan_mat, '/art-v2/home/decor-tartan-mat.png')
  scene.load.image(HOME_DECOR_KEYS.holly_wreath, '/art-v2/home/decor-holly-wreath.png')
  scene.load.image(HOME_DECOR_KEYS.stockings_garland, '/art-v2/home/decor-stockings-garland.png')
  scene.load.image(HOME_DECOR_KEYS.desk_mini_tree, '/art-v2/home/decor-desk-mini-tree.png')
  scene.load.image(HOME_DECOR_KEYS.desk_candle, '/art-v2/home/decor-desk-candle.png')
  scene.load.image(HOME_DECOR_KEYS.desk_musicbox, '/art-v2/home/decor-desk-musicbox.png')
  scene.load.image(HOME_DECOR_KEYS.desk_cocoa, '/art-v2/home/decor-desk-cocoa.png')
  scene.load.image(HOME_DECOR_KEYS.desk_anniv180_plush, '/art-v2/home/decor-desk-anniv180-plush.png')

  // Phase 3F · Whole-house Winter Hearth furniture swaps + Study laptop gear
  scene.load.image(FIXTURE_ART_KEYS.homeSofaBaseWinter, '/art-v2/home/sofa-base-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.homeSofaFrontWinter, '/art-v2/home/sofa-front-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.homeRugWinter, '/art-v2/home/rug-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.homeFireplaceWinter, '/art-v2/home/fireplace-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.homeTvWinter, '/art-v2/home/tv-case-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.studyDeskWinter, '/art-v2/study/study-desk-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.studyChairEmptyWinter, '/art-v2/study/study-chair-empty-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.studyChairFrontWinter, '/art-v2/study/study-chair-front-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.studyRugWinter, '/art-v2/study/study-rug-winter-hearth.png')
  scene.load.image(FIXTURE_ART_KEYS.studyLaptopClosed, '/art-v2/study/study-laptop-closed.png')
  scene.load.image(FIXTURE_ART_KEYS.studyLaptopOpen0, '/art-v2/study/study-laptop-open-0.png')
  scene.load.image(FIXTURE_ART_KEYS.studyLaptopOpen1, '/art-v2/study/study-laptop-open-1.png')

  // Phase 3C · 10 Winter Main Island snow-covered 16-bit PNGs
  scene.load.image(WINTER_ISLAND_KEYS.ancientOakTrunk, '/art-v2/winter/ancient-oak-trunk-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.ancientOakCanopy, '/art-v2/winter/ancient-oak-canopy-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.oakCanopy, '/art-v2/winter/oak-canopy-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.oliveCanopy, '/art-v2/winter/olive-canopy-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.cottage, '/art-v2/winter/cottage-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.lighthouse, '/art-v2/winter/lighthouse-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.gardenArch, '/art-v2/winter/garden-arch-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.mailbox, '/art-v2/winter/mailbox-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.bench, '/art-v2/winter/bench-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.lantern, '/art-v2/winter/lantern-winter.png')
  scene.load.image(WINTER_ISLAND_KEYS.anniv180Banner, '/art-v2/winter/anniv180-banner.png')

  // Phase 3D · Builder Dwarf Crew 24-frame atlas + 18 standalone festive garland & shoreline PNGs
  scene.load.atlas(
    DECORATOR_CREW_ATLAS,
    '/art-v2/winter/decorator-crew-atlas.png',
    '/art-v2/winter/decorator-crew-atlas.json',
  )
  scene.load.image(XMAS_ISLAND_KEYS.snowmanPrep, '/art-v2/winter/xmas-snowman-prep.png')
  scene.load.image(XMAS_ISLAND_KEYS.snowmanFull, '/art-v2/winter/xmas-snowman-full.png')
  scene.load.image(XMAS_ISLAND_KEYS.ladder, '/art-v2/winter/xmas-ladder.png')
  scene.load.image(XMAS_ISLAND_KEYS.decorCrate, '/art-v2/winter/xmas-decor-crate.png')
  scene.load.image(XMAS_ISLAND_KEYS.outdoorTree, '/art-v2/winter/xmas-outdoor-tree.png')
  scene.load.image(XMAS_ISLAND_KEYS.doorWreath, '/art-v2/winter/xmas-door-wreath.png')
  scene.load.image(XMAS_ISLAND_KEYS.lampBow, '/art-v2/winter/xmas-lamp-bow.png')
  scene.load.image(XMAS_ISLAND_KEYS.pierPost, '/art-v2/winter/xmas-pier-post.png')
  scene.load.image(XMAS_ISLAND_KEYS.giftSled, '/art-v2/winter/xmas-gift-sled.png')
  scene.load.image(XMAS_ISLAND_KEYS.oakStar, '/art-v2/winter/xmas-oak-star.png')
  scene.load.image(XMAS_ISLAND_KEYS.eavesGarlandFull, '/art-v2/winter/xmas-eaves-garland-full.png')
  scene.load.image(XMAS_ISLAND_KEYS.eavesGarlandPrep, '/art-v2/winter/xmas-eaves-garland-prep.png')
  scene.load.image(XMAS_ISLAND_KEYS.gableGarland, '/art-v2/winter/xmas-gable-garland.png')
  scene.load.image(XMAS_ISLAND_KEYS.archGarland, '/art-v2/winter/xmas-arch-garland.png')
  scene.load.image(XMAS_ISLAND_KEYS.towerGarland, '/art-v2/winter/xmas-tower-garland.png')
  scene.load.image(XMAS_ISLAND_KEYS.shoreLantern, '/art-v2/winter/xmas-shore-lantern.png')
  scene.load.image(XMAS_ISLAND_KEYS.snowLantern, '/art-v2/winter/xmas-snow-lantern.png')
  scene.load.image(XMAS_ISLAND_KEYS.hollyBush, '/art-v2/winter/xmas-holly-bush.png')

  // Phase 3E · 11 Winter & Christmas sub-scene 16-bit PNGs (Grove / Seaside / Garden / Study)
  scene.load.image(WINTER_SUBSCENE_KEYS.groveOakTrunk, '/art-v2/winter/grove-oak-trunk-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.groveOakCanopy, '/art-v2/winter/grove-oak-canopy-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.groveMat, '/art-v2/winter/grove-mat-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.groveStarOrnament, '/art-v2/winter/grove-star-ornament.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.seasideDeck, '/art-v2/winter/seaside-deck-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.seasideReed, '/art-v2/winter/seaside-reed-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.seasideReedSmall, '/art-v2/winter/seaside-reed-small-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.gardenPergola, '/art-v2/winter/garden-pergola-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.gardenPergolaGarland, '/art-v2/winter/garden-pergola-garland.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.gardenHydrangea, '/art-v2/winter/garden-hydrangea-winter.png')
  scene.load.image(WINTER_SUBSCENE_KEYS.studyWindowGarland, '/art-v2/winter/study-window-garland.png')

  // Phase 2.5D + 3I · GardenScene 16-bit flowers/butterflies atlas + winter crops atlas + 9 props
  scene.load.atlas(
    GARDEN_FLOWERS_ATLAS,
    '/art-v2/garden/garden-flowers-atlas.png',
    '/art-v2/garden/garden-flowers-atlas.json',
  )
  scene.load.atlas(
    GARDEN_WINTER_FLOWERS_ATLAS,
    '/art-v2/garden/garden-winter-flowers-atlas.png',
    '/art-v2/garden/garden-winter-flowers-atlas.json',
  )
  scene.load.image(GARDEN_ART_KEYS.pergola, '/art-v2/garden/garden-pergola.png')
  scene.load.image(GARDEN_ART_KEYS.workbench, '/art-v2/garden/garden-workbench.png')
  scene.load.image(GARDEN_ART_KEYS.bouquetTable, '/art-v2/garden/garden-bouquet-table.png')
  scene.load.image(GARDEN_ART_KEYS.basketRibbon, '/art-v2/garden/garden-basket-ribbon.png')
  scene.load.image(GARDEN_ART_KEYS.pots, '/art-v2/garden/garden-pots.png')
  scene.load.image(GARDEN_ART_KEYS.barrel, '/art-v2/garden/garden-barrel.png')
  scene.load.image(GARDEN_ART_KEYS.hydrangeaBlue, '/art-v2/garden/garden-hydrangea-blue.png')
  scene.load.image(GARDEN_ART_KEYS.hydrangeaPink, '/art-v2/garden/garden-hydrangea-pink.png')
  scene.load.image(GARDEN_ART_KEYS.hydrangeaCream, '/art-v2/garden/garden-hydrangea-cream.png')

  // Phase 2.5E · StudyScene 6 carved-oak fixtures + 20-frame props atlas
  scene.load.atlas(
    STUDY_PROPS_ATLAS,
    '/art-v2/study/study-props-atlas.png',
    '/art-v2/study/study-props-atlas.json',
  )
  scene.load.image(STUDY_ART_KEYS.rug, '/art-v2/study/study-rug.png')
  scene.load.image(STUDY_ART_KEYS.hatch, '/art-v2/study/study-hatch.png')
  scene.load.image(STUDY_ART_KEYS.bookshelf, '/art-v2/study/study-bookshelf.png')
  scene.load.image(STUDY_ART_KEYS.clock, '/art-v2/study/study-clock.png')
  scene.load.image(STUDY_ART_KEYS.desk, '/art-v2/study/study-desk.png')
  scene.load.image(STUDY_ART_KEYS.windowFrame, '/art-v2/study/study-window-frame.png')
}
