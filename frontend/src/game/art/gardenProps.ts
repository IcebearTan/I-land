import type Phaser from 'phaser'
import { GARDEN_ART_KEYS } from '../../visual/artV2'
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

/** 绘制无缝横向覆盖至出血边缘的临海白橡木栅栏（与草坡和远海无缝衔接）。 */
export function paintGardenFence(ctx: CanvasRenderingContext2D): void {
  for (let fx = -GARDEN_BLEED_X + 6; fx < GARDEN_W + GARDEN_BLEED_X - 6; fx += 14) {
    px(ctx, fx, 51, 5, 17, '#5c371e')
    px(ctx, fx + 1, 50, 3, 16, '#edd5a8')
    px(ctx, fx + 1, 50, 1, 15, '#fff7e4')
    px(ctx, fx + 3, 52, 1, 13, '#cfa974')
  }
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 3, '#a4754a')
  px(ctx, -GARDEN_BLEED_X, 55, GARDEN_CANVAS_W, 1, '#ecd09c')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 2, '#805332')
  px(ctx, -GARDEN_BLEED_X, 62, GARDEN_CANVAS_W, 1, '#b68556')
}

export interface MountedGardenProps {
  basketRibbon: Phaser.GameObjects.Image
}

/**
 * 阶段 2.5D · 挂载海风花圃全部 16-bit PNG 道具与海风绣球灌木（原生 1:1 网格 + 立体 Y-sort 遮挡）：
 * - 原木玫瑰紫藤花棚拱门与 5 颗串灯对齐 GARDEN_PROPS.bulbs；
 * - 左侧工作台与右侧邮花篮台对齐提灯、红陶花瓶、邮花篮与蜂蜡烛杯光影锚点，并支持人物在前后自然穿行；
 * - 西南陶盆、东南蓄水木桶与沿栅栏三色海风绣球零焊死草地，直接兼容后续换肤底座。
 */
export function mountGardenProps(scene: Phaser.Scene): MountedGardenProps {
  // 1. 沿临海白橡木栅栏脚部的三色海风绣球花灌木丛（覆盖左右出血区）
  const hydrangeas: ReadonlyArray<readonly [number, number, string]> = [
    [-96, 57, GARDEN_ART_KEYS.hydrangeaBlue],
    [-50, 56, GARDEN_ART_KEYS.hydrangeaPink],
    [-6, 58, GARDEN_ART_KEYS.hydrangeaCream],
    [28, 57, GARDEN_ART_KEYS.hydrangeaBlue],
    [260, 57, GARDEN_ART_KEYS.hydrangeaPink],
    [298, 58, GARDEN_ART_KEYS.hydrangeaBlue],
    [340, 56, GARDEN_ART_KEYS.hydrangeaCream],
    [384, 57, GARDEN_ART_KEYS.hydrangeaPink],
  ]
  for (const [hx, hy, key] of hydrangeas) {
    scene.add.image(hx, hy, key).setOrigin(0, 0).setDepth(3)
  }

  // 2. 中央原木玫瑰紫藤花棚拱门（世界坐标 72, 14；人物可行走区域 y >= 74 始终位于其前）
  scene.add.image(72, 14, GARDEN_ART_KEYS.pergola).setOrigin(0, 0).setDepth(6)

  // 3. 左侧精雕园艺工作台（世界坐标 17, 98；Y-sort 允许人物绕至桌后照料与翻看花谱）
  scene.add.image(17, 98, GARDEN_ART_KEYS.workbench).setOrigin(0, 0).setDepth(12 + 132 / 20)

  // 4. 右侧花束包装台 + 邮花篮（世界坐标 252, 104；Y-sort 与提手顶部的未拆丝带蝴蝶结）
  scene.add.image(252, 104, GARDEN_ART_KEYS.bouquetTable).setOrigin(0, 0).setDepth(12 + 134 / 20)
  const basketRibbon = scene.add
    .image(GARDEN_PROPS.bouquetBasket.x, GARDEN_PROPS.bouquetBasket.y - 13, GARDEN_ART_KEYS.basketRibbon)
    .setOrigin(0.5, 0.5)
    .setDepth(12 + 136 / 20)
    .setVisible(false)

  // 5. 角落生活感小景：西南叠放红陶花盆组 & 东南橡木蓄水木桶与木水勺
  scene.add.image(62, 170, GARDEN_ART_KEYS.pots).setOrigin(0, 0).setDepth(12 + 185 / 20)
  scene.add.image(248, 168, GARDEN_ART_KEYS.barrel).setOrigin(0, 0).setDepth(12 + 186 / 20)

  return { basketRibbon }
}
