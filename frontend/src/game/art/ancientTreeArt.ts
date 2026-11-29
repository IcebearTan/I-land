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
}

export function buildAncientTreeArt(scene: Phaser.Scene): void {
  buildTreeEcoSprites(scene)
}
