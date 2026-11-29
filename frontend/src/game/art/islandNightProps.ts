import type Phaser from 'phaser'
import { hash2 } from '../art'
import { ANCIENT_TREE, landDistance, PixelArt, WORLD } from './island'

export const NIGHT_MICRO_LAMPS = {
  dockPost: { x: 336, y: 429, lightX: 336, lightY: 424 },
  picnicCandle: { x: 372, y: 304, lightX: 372, lightY: 301 },
  gardenNorth: { x: 131, y: 245, lightX: 131, lightY: 241 },
  gardenSouth: { x: 201, y: 308, lightX: 201, lightY: 304 },
  benchLantern: { x: 421, y: 240, lightX: 421, lightY: 234 },
  ancientRootJar: { x: ANCIENT_TREE.x + 31, y: ANCIENT_TREE.y + 8, lightX: ANCIENT_TREE.x + 31, lightY: ANCIENT_TREE.y + 4 },
  ancientBoughLamp: { x: ANCIENT_TREE.x - 25, y: ANCIENT_TREE.y - 36, lightX: ANCIENT_TREE.x - 25, lightY: ANCIENT_TREE.y - 39 },
} as const

/** 百年古树枝叶间极克制的微光小灯点（仅黄昏/夜间柔和亮起，白天保持纯自然树冠）。 */
export const ANCIENT_TREE_NIGHT_LIGHTS: ReadonlyArray<readonly [number, number, boolean]> = [
  [ANCIENT_TREE.x - 42, ANCIENT_TREE.y - 52, false],
  [ANCIENT_TREE.x - 28, ANCIENT_TREE.y - 72, true],
  [ANCIENT_TREE.x - 10, ANCIENT_TREE.y - 58, false],
  [ANCIENT_TREE.x + 8, ANCIENT_TREE.y - 78, true],
  [ANCIENT_TREE.x + 26, ANCIENT_TREE.y - 62, false],
  [ANCIENT_TREE.x + 41, ANCIENT_TREE.y - 48, true],
  [ANCIENT_TREE.x + 16, ANCIENT_TREE.y - 44, false],
  [ANCIENT_TREE.x - 14, ANCIENT_TREE.y - 84, false],
]

export interface SeaGlintSpec {
  x: number
  y: number
  w: number
  phase: number
}

export interface SeaStarSpec {
  x: number
  y: number
  phase: number
  big: boolean
}

/** Deterministic eastern & southern ocean wave crests that ignite when swept by the lighthouse beam. */
export function buildSeaBeamGlints(): SeaGlintSpec[] {
  const glints: SeaGlintSpec[] = []
  for (let i = 0; i < 240 && glints.length < 64; i++) {
    const x = Math.floor(330 + hash2(i, 71) * (WORLD.width - 338))
    const y = Math.floor(58 + hash2(i, 83) * (WORLD.height - 74))
    if (landDistance(x, y) < 1.015) continue
    glints.push({
      x,
      y,
      w: 3 + (i % 4),
      phase: hash2(i, 97) * Math.PI * 2,
    })
  }
  return glints
}

/** Subtle twinkling starlight reflections scattered across the deep night sea surrounding the island. */
export function buildSeaStarReflections(): SeaStarSpec[] {
  const stars: SeaStarSpec[] = []
  for (let i = 0; i < 180 && stars.length < 28; i++) {
    const x = Math.floor(16 + hash2(i, 113) * (WORLD.width - 32))
    const y = Math.floor(16 + hash2(i, 127) * (WORLD.height - 32))
    if (landDistance(x, y) < 1.18) continue
    stars.push({ x, y, phase: hash2(i, 139) * Math.PI * 2, big: i % 5 === 0 })
  }
  return stars
}

/**
 * Tiny handcrafted Stardew-style warm micro-lanterns (zero obstacle/collision impact)
 * that weave the dock, garden, picnic blanket, bench, cottage and lighthouse into one warm night island.
 */
export function placeIslandNightProps(scene: Phaser.Scene): void {
  if (!scene.textures.exists('micro-lantern-dock')) {
    const p = new PixelArt(7, 10)
    p.rect(2, 0, 3, 2, '#523221')
    p.rect(1, 2, 5, 6, '#523221')
    p.rect(2, 3, 3, 4, '#ffd98a')
    p.rect(3, 4, 1, 2, '#fffaf0')
    p.rect(2, 8, 3, 2, '#6e4529')
    p.texture(scene, 'micro-lantern-dock')
  }
  if (!scene.textures.exists('micro-lantern-jar')) {
    const p = new PixelArt(5, 7)
    p.rect(1, 0, 3, 1, '#6e4529')
    p.rect(0, 1, 5, 5, '#8a5a38')
    p.rect(1, 2, 3, 3, '#ffd98a')
    p.rect(2, 2, 1, 2, '#fffaf0')
    p.rect(1, 6, 3, 1, '#523221')
    p.texture(scene, 'micro-lantern-jar')
  }
  if (!scene.textures.exists('micro-lantern-post')) {
    const p = new PixelArt(7, 15)
    p.rect(3, 6, 2, 9, '#523221')
    p.rect(3, 7, 1, 7, '#99643d')
    p.rect(1, 1, 5, 6, '#523221')
    p.rect(2, 2, 3, 4, '#ffd98a')
    p.rect(3, 3, 1, 2, '#fffaf0')
    p.rect(0, 0, 7, 2, '#66706a')
    p.texture(scene, 'micro-lantern-post')
  }

  if (!scene.textures.exists('micro-lantern-hanging')) {
    const p = new PixelArt(5, 9)
    p.rect(2, 0, 1, 2, '#523221')
    p.rect(1, 2, 3, 1, '#6e4529')
    p.rect(0, 3, 5, 5, '#523221')
    p.rect(1, 4, 3, 3, '#ffd98a')
    p.rect(2, 4, 1, 2, '#fffaf0')
    p.rect(1, 8, 3, 1, '#6e4529')
    p.texture(scene, 'micro-lantern-hanging')
  }

  scene.add.image(NIGHT_MICRO_LAMPS.dockPost.x, NIGHT_MICRO_LAMPS.dockPost.y, 'micro-lantern-dock')
    .setOrigin(0.5, 1).setDepth(NIGHT_MICRO_LAMPS.dockPost.y + 1)
  scene.add.image(NIGHT_MICRO_LAMPS.picnicCandle.x, NIGHT_MICRO_LAMPS.picnicCandle.y, 'micro-lantern-jar')
    .setOrigin(0.5, 1).setDepth(2.5)
  scene.add.image(NIGHT_MICRO_LAMPS.gardenNorth.x, NIGHT_MICRO_LAMPS.gardenNorth.y, 'micro-lantern-jar')
    .setOrigin(0.5, 1).setDepth(NIGHT_MICRO_LAMPS.gardenNorth.y + 1)
  scene.add.image(NIGHT_MICRO_LAMPS.gardenSouth.x, NIGHT_MICRO_LAMPS.gardenSouth.y, 'micro-lantern-jar')
    .setOrigin(0.5, 1).setDepth(NIGHT_MICRO_LAMPS.gardenSouth.y + 1)
  scene.add.image(NIGHT_MICRO_LAMPS.benchLantern.x, NIGHT_MICRO_LAMPS.benchLantern.y, 'micro-lantern-post')
    .setOrigin(0.5, 1).setDepth(NIGHT_MICRO_LAMPS.benchLantern.y)
  scene.add.image(NIGHT_MICRO_LAMPS.ancientRootJar.x, NIGHT_MICRO_LAMPS.ancientRootJar.y, 'micro-lantern-jar')
    .setOrigin(0.5, 1).setDepth(NIGHT_MICRO_LAMPS.ancientRootJar.y + 1)
  scene.add.image(NIGHT_MICRO_LAMPS.ancientBoughLamp.x, NIGHT_MICRO_LAMPS.ancientBoughLamp.y, 'micro-lantern-hanging')
    .setOrigin(0.5, 1).setDepth(ANCIENT_TREE.y + 23)
}
