import Phaser from 'phaser'
import { paintGardenSoilBeds } from './gardenBeds'
import { paintGardenGround } from './gardenGround'
import { paintGardenFence } from './gardenProps'

/** 海风花圃 16-bit 核心箱庭尺寸（320×240）与无黑边无缝延展画布（560×760）。 */
export const GARDEN_W = 320
export const GARDEN_H = 240
export const GARDEN_BLEED_X = 120
export const GARDEN_BLEED_TOP = 260
export const GARDEN_BLEED_BOTTOM = 260
export const GARDEN_CANVAS_W = GARDEN_W + GARDEN_BLEED_X * 2
export const GARDEN_CANVAS_H = GARDEN_H + GARDEN_BLEED_TOP + GARDEN_BLEED_BOTTOM
export const GARDEN_BG_KEY = 'garden-diorama-bg-v6'

export interface GardenBedAnchor {
  slot: number
  /** 高架木花床中心 X/Y（相对 320×240 核心坐标系） */
  x: number
  y: number
  /** 人物站立照料的落脚点与朝向 */
  standX: number
  standY: number
  face: 'up' | 'down'
}

/** 2 行 × 3 列（6 格）雕花橡木高架种植床布局；上排从上方草径俯看，下排从下方石径照料，绝不压花床。 */
export const GARDEN_BEDS: readonly GardenBedAnchor[] = [
  { slot: 0, x: 112, y: 112, standX: 112, standY: 85, face: 'down' },
  { slot: 1, x: 162, y: 112, standX: 162, standY: 85, face: 'down' },
  { slot: 2, x: 212, y: 112, standX: 212, standY: 85, face: 'down' },
  { slot: 3, x: 112, y: 158, standX: 112, standY: 194, face: 'up' },
  { slot: 4, x: 162, y: 158, standX: 162, standY: 194, face: 'up' },
  { slot: 5, x: 212, y: 158, standX: 212, standY: 194, face: 'up' },
]

export const GARDEN_PROPS = {
  benchLantern: { x: 34, y: 108 },
  vase: { x: 58, y: 111 },
  bouquetBasket: { x: 274, y: 120 },
  basketCandle: { x: 290, y: 114 },
  playerIdle: { x: 162, y: 196 },
  bulbs: [
    { x: 96, y: 62 },
    { x: 128, y: 57 },
    { x: 160, y: 55 },
    { x: 192, y: 57 },
    { x: 224, y: 62 },
  ] as const,
}

/** 烘焙海风花圃无缝延展 16-bit 像素底图（天空云月 + 远海 + 阳光草坪 + 奶油碎石庭院 + 园艺道具）。 */
export function paintGardenBackdrop(scene: Phaser.Scene, hour: number): void {
  const tex = (
    scene.textures.exists(GARDEN_BG_KEY)
      ? scene.textures.get(GARDEN_BG_KEY)
      : scene.textures.createCanvas(GARDEN_BG_KEY, GARDEN_CANVAS_W, GARDEN_CANVAS_H)
  ) as Phaser.Textures.CanvasTexture
  const ctx = tex.getContext()
  paintGardenGround(ctx, hour)
  paintGardenFence(ctx)
  paintGardenSoilBeds(ctx)
  tex.refresh()
}
