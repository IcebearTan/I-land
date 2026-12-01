import type Phaser from 'phaser'
import { GARDEN_ART_KEYS, WINTER_SUBSCENE_KEYS } from '../../visual/artV2'
import { getActiveSeason, isWinterSeason } from '../../visual/season'
import {
  GARDEN_BLEED_TOP,
  GARDEN_BLEED_X,
  GARDEN_CANVAS_W,
  GARDEN_PROPS,
  GARDEN_W,
} from './gardenArt'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.floor(x + GARDEN_BLEED_X), Math.floor(y + GARDEN_BLEED_TOP), Math.floor(w), Math.floor(h))
}

/** 绘制无缝横向覆盖至出血边缘的临海白橡木栅栏（冬季自动在栏柱顶帽与上横梁覆薄雪）。 */
export function paintGardenFence(ctx: CanvasRenderingContext2D): void {
  const winter = isWinterSeason()
  for (let fx = -GARDEN_BLEED_X + 6; fx < GARDEN_W + GARDEN_BLEED_X - 6; fx += 14) {
    px(ctx, fx, 51, 5, 17, '#5c371e')
    px(ctx, fx + 1, 50, 3, 16, '#edd5a8')
    px(ctx, fx + 1, 50, 1, 15, '#fff7e4')
    px(ctx, fx + 3, 52, 1, 13, '#cfa974')
    if (winter) {
      px(ctx, fx, 49, 5, 2, '#eef5fc')
      px(ctx, fx + 1, 49, 3, 1, '#fcfaf5')
      px(ctx, fx + 1, 51, 3, 1, '#b8d0e6')
    }
  }
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 3, '#a4754a')
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 1, winter ? '#e4eff8' : '#ecd09c')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 2, '#805332')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 1, '#b68556')
}

export interface MountedGardenProps {
  basketRibbon: Phaser.GameObjects.Image
  refreshSeason: () => void
}

/**
 * 阶段 2.5D + 3E · 挂载海风花圃全部 16-bit PNG 道具与海风绣球/冬青灌木（原生 1:1 网格 + 立体 Y-sort 遮挡）。
 */
export function mountGardenProps(scene: Phaser.Scene): MountedGardenProps {
  const season = getActiveSeason()
  const winter = isWinterSeason(season)

  // 1. 沿临海白橡木栅栏脚部的三色海风绣球花灌木丛（冬季切换为霜雪冬青红果灌木）
  const hydrangeaDefs: ReadonlyArray<readonly [number, number, string]> = [
    [-96, 57, GARDEN_ART_KEYS.hydrangeaBlue],
    [-50, 56, GARDEN_ART_KEYS.hydrangeaPink],
    [-6, 58, GARDEN_ART_KEYS.hydrangeaCream],
    [28, 57, GARDEN_ART_KEYS.hydrangeaBlue],
    [260, 57, GARDEN_ART_KEYS.hydrangeaPink],
    [298, 58, GARDEN_ART_KEYS.hydrangeaBlue],
    [340, 56, GARDEN_ART_KEYS.hydrangeaCream],
    [384, 57, GARDEN_ART_KEYS.hydrangeaPink],
  ]
  const hydrangeaImgs = hydrangeaDefs.map(([hx, hy, summerKey]) => ({
    summerKey,
    img: scene.add
      .image(
        hx,
        hy,
        winter && scene.textures.exists(WINTER_SUBSCENE_KEYS.gardenHydrangea)
          ? WINTER_SUBSCENE_KEYS.gardenHydrangea
          : summerKey,
      )
      .setOrigin(0, 0)
      .setDepth(3),
  }))

  // 2. 中央原木玫瑰紫藤花棚拱门（冬季覆雪松藤 + 圣诞叠加独立松枝彩灯花环）
  const pergolaImg = scene.add
    .image(
      72,
      14,
      winter && scene.textures.exists(WINTER_SUBSCENE_KEYS.gardenPergola)
        ? WINTER_SUBSCENE_KEYS.gardenPergola
        : GARDEN_ART_KEYS.pergola,
    )
    .setOrigin(0, 0)
    .setDepth(6)

  const pergolaGarland = scene.textures.exists(WINTER_SUBSCENE_KEYS.gardenPergolaGarland)
    ? scene.add
        .image(83, 26, WINTER_SUBSCENE_KEYS.gardenPergolaGarland)
        .setOrigin(0, 0)
        .setDepth(6.5)
        .setVisible(season === 'christmas')
    : undefined

  // 3. 左侧精雕园艺工作台
  scene.add.image(17, 98, GARDEN_ART_KEYS.workbench).setOrigin(0, 0).setDepth(12 + 132 / 20)

  // 4. 右侧花束包装台 + 邮花篮
  scene.add.image(252, 104, GARDEN_ART_KEYS.bouquetTable).setOrigin(0, 0).setDepth(12 + 134 / 20)
  const basketRibbon = scene.add
    .image(GARDEN_PROPS.bouquetBasket.x, GARDEN_PROPS.bouquetBasket.y - 13, GARDEN_ART_KEYS.basketRibbon)
    .setOrigin(0.5, 0.5)
    .setDepth(12 + 136 / 20)
    .setVisible(false)

  // 5. 角落生活感小景：西南叠放红陶花盆组 & 东南橡木蓄水木桶与木水勺
  scene.add.image(62, 170, GARDEN_ART_KEYS.pots).setOrigin(0, 0).setDepth(12 + 185 / 20)
  scene.add.image(248, 168, GARDEN_ART_KEYS.barrel).setOrigin(0, 0).setDepth(12 + 186 / 20)

  const refreshSeason = () => {
    const cur = getActiveSeason()
    const w = isWinterSeason(cur)
    const hasHyd = w && scene.textures.exists(WINTER_SUBSCENE_KEYS.gardenHydrangea)
    for (const h of hydrangeaImgs) {
      h.img.setTexture(hasHyd ? WINTER_SUBSCENE_KEYS.gardenHydrangea : h.summerKey)
    }
    pergolaImg.setTexture(
      w && scene.textures.exists(WINTER_SUBSCENE_KEYS.gardenPergola)
        ? WINTER_SUBSCENE_KEYS.gardenPergola
        : GARDEN_ART_KEYS.pergola,
    )
    pergolaGarland?.setVisible(cur === 'christmas')
  }

  return { basketRibbon, refreshSeason }
}
