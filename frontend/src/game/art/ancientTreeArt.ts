import type Phaser from 'phaser'
import { PixelArt } from './island'
import { ANCIENT_OAK_CANOPY_KEY, ANCIENT_OAK_TRUNK_KEY } from '../../visual/artV2'

export const ANCIENT_TRUNK_KEY = ANCIENT_OAK_TRUNK_KEY
export const ANCIENT_CANOPY_KEY = ANCIENT_OAK_CANOPY_KEY

/** 132x124 像素百年古橡树图层锚点（树干落土 y=114，树冠摇摆枢轴 y=66）。 */
export const ANCIENT_OAK_META = {
  width: 132,
  height: 124,
  trunkAnchorY: 114,
  canopyPivotY: 66,
} as const

function buildTreeEcoSprites(scene: Phaser.Scene): void {
  const leafOak = new PixelArt(4, 3)
  leafOak.rect(1, 0, 2, 1, '#b3d678')
  leafOak.rect(0, 1, 3, 1, '#7cb860')
  leafOak.rect(1, 2, 2, 1, '#538e49')
  leafOak.texture(scene, 'tree-leaf-oak-v1')

  const leafOlive = new PixelArt(4, 3)
  leafOlive.rect(1, 0, 2, 1, '#e0e397')
  leafOlive.rect(0, 1, 3, 1, '#b5bd63')
  leafOlive.rect(1, 2, 2, 1, '#7f8745')
  leafOlive.texture(scene, 'tree-leaf-olive-v1')

  const petal = new PixelArt(4, 3)
  petal.rect(1, 0, 2, 1, '#ffd9e3')
  petal.rect(0, 1, 3, 1, '#f49cb2')
  petal.rect(1, 2, 2, 1, '#e27b96')
  petal.texture(scene, 'tree-petal-v1')

  const acorn = new PixelArt(6, 6)
  acorn.rect(2, 0, 2, 1, '#5a351d')
  acorn.rect(1, 1, 4, 2, '#6f4224')
  acorn.rect(2, 1, 2, 1, '#9a653c')
  acorn.rect(1, 3, 4, 2, '#c88b4b')
  acorn.rect(2, 3, 1, 1, '#e6b877')
  acorn.rect(2, 5, 2, 1, '#8c5a2c')
  acorn.texture(scene, 'tree-acorn-v1')

  for (let frame = 0; frame < 2; frame++) {
    const b = new PixelArt(8, 6)
    b.rect(2, 2, 4, 3, '#6da8cc')
    b.rect(3, 2, 2, 2, '#9fd0e8')
    b.rect(5, 2, 2, 2, '#6da8cc')
    b.rect(7, 3, 1, 1, '#f3b758')
    b.rect(5, 2, 1, 1, '#2d2438')
    if (frame === 0) {
      b.rect(1, 0, 3, 2, '#4d82a6')
      b.rect(2, 1, 2, 1, '#9fd0e8')
    } else {
      b.rect(1, 3, 3, 2, '#4d82a6')
    }
    b.texture(scene, `tree-bird-${frame}`)
  }

  // 阶段 3C · 冬季摇树专属粒子：蓬松落雪团、冰晶微星、红胸冬日知更鸟
  const snowPuff = new PixelArt(4, 3)
  snowPuff.rect(1, 0, 2, 1, '#fcfaf4')
  snowPuff.rect(0, 1, 4, 1, '#eef5fc')
  snowPuff.rect(1, 2, 2, 1, '#bfd5e8')
  snowPuff.texture(scene, 'tree-snow-puff-v1')

  const iceSpark = new PixelArt(3, 3)
  iceSpark.rect(1, 0, 1, 3, '#d4eefc')
  iceSpark.rect(0, 1, 3, 1, '#d4eefc')
  iceSpark.rect(1, 1, 1, 1, '#fcfaf4')
  iceSpark.texture(scene, 'tree-ice-spark-v1')

  for (let frame = 0; frame < 2; frame++) {
    const r = new PixelArt(8, 6)
    r.rect(2, 2, 4, 3, '#7b5844')
    r.rect(4, 3, 3, 2, '#d85b4c') // 红胸脯
    r.rect(5, 2, 2, 1, '#9c735a')
    r.rect(7, 3, 1, 1, '#f3b758')
    r.rect(5, 2, 1, 1, '#2b1710')
    if (frame === 0) {
      r.rect(1, 0, 3, 2, '#5a3d2d')
      r.rect(2, 1, 2, 1, '#a9846a')
    } else {
      r.rect(1, 3, 3, 2, '#5a3d2d')
    }
    r.texture(scene, `tree-robin-${frame}`)
  }

  // 树下时间胶囊极克制自然痕迹（松动新土 / 鹅卵石 / 三叶草 / 久未开启时盛开的小野花）
  const soil = new PixelArt(9, 5)
  soil.rect(2, 1, 5, 1, '#a97349')
  soil.rect(1, 2, 7, 2, '#8a5a38')
  soil.rect(3, 2, 3, 1, '#b88255')
  soil.rect(0, 4, 9, 1, '#5d3820')
  soil.rect(1, 3, 1, 1, '#639b4d')
  soil.rect(7, 3, 1, 1, '#639b4d')
  soil.texture(scene, 'capsule-trace-soil')

  const pebble = new PixelArt(7, 5)
  pebble.rect(2, 1, 3, 1, '#efe7d6')
  pebble.rect(1, 2, 5, 2, '#d1c6b0')
  pebble.rect(2, 2, 2, 1, '#f8f2e4')
  pebble.rect(1, 4, 5, 1, '#7f7565')
  pebble.rect(0, 3, 1, 1, '#5c9149')
  pebble.texture(scene, 'capsule-trace-pebble')

  const clover = new PixelArt(7, 6)
  clover.rect(2, 0, 3, 2, '#89c462')
  clover.rect(3, 0, 1, 1, '#b8e084')
  clover.rect(0, 2, 3, 2, '#69a64f')
  clover.rect(4, 2, 3, 2, '#69a64f')
  clover.rect(2, 2, 3, 2, '#497e3e')
  clover.rect(3, 4, 1, 2, '#3d6935')
  clover.texture(scene, 'capsule-trace-clover')

  const matureFlower = new PixelArt(6, 7)
  matureFlower.rect(2, 0, 2, 1, '#ffe680')
  matureFlower.rect(1, 1, 4, 2, '#f5c04f')
  matureFlower.rect(2, 1, 2, 1, '#fff6cc')
  matureFlower.rect(2, 3, 2, 1, '#639b4d')
  matureFlower.rect(2, 4, 1, 3, '#4c7f3f')
  matureFlower.rect(3, 5, 2, 1, '#75b257')
  matureFlower.texture(scene, 'capsule-mature-flower')
}

export function buildAncientTreeArt(scene: Phaser.Scene): void {
  buildTreeEcoSprites(scene)
}
