import type Phaser from 'phaser'
import { FIXTURE_ART_KEYS, HOME_ATLAS, HOME_PROP_KEYS } from '../../visual/artV2'
import { getActiveSeason, isDecorEnabled } from '../../visual/season'
import { PixelArt } from './island'
import { HOME_WINDOW_KEY, paintInteriorWindow } from './interiorWindow'

import { HOME_LAYERS } from '../../interior/layout'
export { HOME_LAYOUT } from '../../interior/layout'

const C = { ink: '#3b2117', cream: '#f5eee2', warm: '#ffd98a', sky: '#7fb6d9', sea: '#3f6f9e', sand: '#f0d9a8', leaf: '#5a944a' }

export function interiorNight(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  return h < 5 || h >= 20 ? 1 : h < 8 ? 1 - (h - 5) / 3 : h < 17 ? 0 : (h - 17) / 3
}

/** 室外窗景按昼夜平滑重绘 4×4 Bayer 海景；室内主体保留暖木原色，由 InteriorLighting 双通道光影统一渲染。 */
export function paintInteriorBackdrop(scene: Phaser.Scene, hour: number): void {
  paintInteriorWindow(scene, hour)
}

/** 27×20 原生节目，逐像素重新构图；不缩放旧 48×28 纹理。 */
export function paintInteriorTV(scene: Phaser.Scene, channel: number, timeMs: number, reducedMotion: boolean, enabled: boolean): void {
  const p = new PixelArt(27, 20)
  const phase = reducedMotion ? .25 : (Math.max(0, Number.isFinite(timeMs) ? timeMs : 0) % 24000) / 24000
  if (!enabled) {
    p.rect(0, 0, 27, 20, '#29333b'); p.rect(2, 2, 23, 16, '#303d43')
    p.polygon([[3, 3], [12, 3], [3, 10]], '#3b4a4e')
  } else if (channel === 0) {
    p.rect(0, 0, 27, 10, C.sky); p.rect(0, 10, 27, 10, C.sea)
    const cloud = Math.round(3 + Math.sin(phase * Math.PI * 2) * 2)
    p.rect(cloud, 3, 7, 1, C.cream); p.rect(cloud + 2, 2, 3, 1, C.cream)
    p.ellipse(19, 11, 5, 2, C.sand); p.ellipse(19, 10, 4, 1, C.leaf)
    p.rect(18, 6, 1, 4, '#6e4529'); p.ellipse(18, 5, 2, 2, '#7cb860')
    for (let row = 0; row < 3; row++) {
      const drift = Math.round(Math.sin(phase * Math.PI * 4 + row) * 2)
      p.rect(3 + row * 5 + drift, 14 + row * 2, 5, 1, C.sky)
    }
    const gull = Math.round(-3 + phase * 33)
    p.rect(gull, 7, 1, 1, C.ink); p.rect(gull + 1, 8, 1, 1, C.ink); p.rect(gull + 2, 7, 1, 1, C.ink)
  } else if (channel === 1) {
    p.rect(0, 0, 27, 11, '#2b1b45'); p.rect(0, 11, 27, 9, '#354869')
    for (const [x, y] of [[3, 3], [8, 5], [23, 4], [5, 9]]) p.rect(x, y, 1, 1, '#b6bfce')
    p.ellipse(17, 5, 3, 3, C.cream); p.ellipse(19, 4, 2, 2, '#2b1b45')
    for (let row = 0; row < 4; row++) {
      const drift = Math.round(Math.sin(phase * Math.PI * 4 + row) * 1.5)
      p.rect(16 - row + drift, 12 + row * 2, 2 + row * 2, 1, row % 2 ? '#a9bcc4' : '#d6d4c4')
    }
  } else {
    p.rect(0, 0, 27, 20, '#e3cfad'); p.rect(19, 1, 7, 10, '#a57951'); p.rect(20, 2, 5, 8, C.sky)
    p.rect(22, 2, 1, 8, C.cream); p.rect(20, 6, 5, 1, C.cream); p.rect(0, 15, 27, 5, '#b58a61')
    p.ellipse(13, 17, 9, 2, '#d99175')
    const breath = phase > .42 && phase < .64 ? 1 : 0
    p.ellipse(14, 13 - breath, 6, 3, '#20222e'); p.ellipse(15, 12 - breath, 4, 1, '#393946')
    p.rect(7, 10, 6, 6, '#20222e'); p.polygon([[7, 11], [7, 7], [10, 11]], '#20222e'); p.polygon([[10, 11], [12, 7], [13, 11]], '#20222e')
    const awake = phase > .13 && phase < .36
    p.rect(8, 12, 1, awake ? 2 : 1, C.warm); p.rect(11, 12, 1, awake ? 2 : 1, C.warm)
    p.rect(19, 13, 4, 2, '#20222e'); p.rect(22, 11 + Math.round(Math.sin(phase * Math.PI * 2)), 2, 3, '#393946')
  }
  for (const [x, y] of [[0, 0], [26, 0], [0, 19], [26, 19]]) p.rect(x, y, 1, 1, '#3d4141')
  p.texture(scene, 'home-tv')
}

export const WALL_CALENDAR = {
  x: 202,
  y: 43,
  visual: { x: 200, y: 41, w: 26, h: 30 },
  stand: { x: 213, y: 122 },
} as const

export const ATTIC_LADDER = {
  x: 113,
  y: 17,
  visual: { x: 111, y: 14, w: 22, h: 90 },
  stand: { x: 122, y: 122 },
} as const

export const WARDROBE_RACK = {
  x: 276,
  y: 144,
  visual: { x: 274, y: 142, w: 28, h: 46 },
  stand: { x: 266, y: 186 },
} as const

export const WAREHOUSE_CHEST = {
  x: 24,
  y: 186,
  visual: { x: 22, y: 184, w: 36, h: 28 },
  stand: { x: 64, y: 204 },
} as const

export const DOOR_PARCEL = {
  x: 238,
  y: 200,
  visual: { x: 234, y: 196, w: 28, h: 24 },
  stand: { x: 228, y: 212 },
} as const

/** 180 天半年纪念客厅固定大圆桌与三层草莓奶油蛋糕（壁炉前暖地，2.5:1 俯斜透视）。 */
export const ANNIV180_CAKE_TABLE = {
  x: 72,
  y: 184,
  visual: { x: 39, y: 120, w: 66, h: 64 },
  stand: { x: 72, y: 196 },
} as const

export interface HomeFixtureImages {
  sofaBase?: Phaser.GameObjects.Image
  sofaFront?: Phaser.GameObjects.Image
  rug?: Phaser.GameObjects.Image
  fireplace?: Phaser.GameObjects.Image
  tvCase?: Phaser.GameObjects.Image
  annivCake?: Phaser.GameObjects.Image
}

export function applyHomeFixtures(images: HomeFixtureImages, fixtures: Record<string, string>): void {
  const swap = (
    img: Phaser.GameObjects.Image | undefined,
    style: string | undefined,
    winterKey: string,
    classicFrame: string,
  ) => {
    if (!img) return
    if (style === 'winter_hearth' && img.scene.textures.exists(winterKey)) {
      img.setTexture(winterKey)
    } else {
      img.setTexture(HOME_ATLAS, classicFrame)
    }
  }
  swap(images.sofaBase, fixtures.sofa, FIXTURE_ART_KEYS.homeSofaBaseWinter, 'sofa-base-day')
  swap(images.sofaFront, fixtures.sofa, FIXTURE_ART_KEYS.homeSofaFrontWinter, 'sofa-front-day')
  swap(images.rug, fixtures.rug, FIXTURE_ART_KEYS.homeRugWinter, 'rug-day')
  swap(images.fireplace, fixtures.fireplace, FIXTURE_ART_KEYS.homeFireplaceWinter, 'fireplace-day')
  swap(images.tvCase, fixtures.tv, FIXTURE_ART_KEYS.homeTvWinter, 'tv-case-day')
}

export function createInteriorArt(scene: Phaser.Scene): HomeFixtureImages {
  paintInteriorTV(scene, 0, 0, true, false)
  paintInteriorWindow(scene, 12)
  const fixtures: HomeFixtureImages = {}
  for (const [key, x, y, depth] of HOME_LAYERS) {
    if (key === 'window-view') {
      scene.add.image(x, y, HOME_WINDOW_KEY).setOrigin(0).setDepth(depth)
    } else {
      const img = scene.add.image(x, y, HOME_ATLAS, `${key}-day`).setOrigin(0).setDepth(depth)
      if (key === 'sofa-base') fixtures.sofaBase = img
      else if (key === 'sofa-front') fixtures.sofaFront = img
      else if (key === 'rug') fixtures.rug = img
      else if (key === 'fireplace') fixtures.fireplace = img
      else if (key === 'tv-case') fixtures.tvCase = img
    }
  }
  scene.add.image(WALL_CALENDAR.x, WALL_CALENDAR.y, HOME_PROP_KEYS.wallCalendar).setOrigin(0).setDepth(3.5)
  scene.add.image(ATTIC_LADDER.x, ATTIC_LADDER.y, HOME_PROP_KEYS.atticLadder).setOrigin(0).setDepth(3.5)
  scene.add.ellipse(WARDROBE_RACK.x + 12, WARDROBE_RACK.y + 40, 18, 6, 0x3b2117, 0.24).setDepth(1.5)
  scene.add.image(WARDROBE_RACK.x, WARDROBE_RACK.y, HOME_PROP_KEYS.wardrobe).setOrigin(0).setDepth(186)
  // 共享储物箱及贴地橡木阴影
  if (isDecorEnabled()) {
    const chestShadow = scene.add.graphics().setDepth(1.6)
    chestShadow.fillStyle(0x3b2117, 0.30).fillRoundedRect(WAREHOUSE_CHEST.x + 2, WAREHOUSE_CHEST.y + 20, 29, 6, 2)
    scene.add.image(WAREHOUSE_CHEST.x, WAREHOUSE_CHEST.y, HOME_PROP_KEYS.warehouseChest).setOrigin(0).setDepth(210)
  }
  // 180 天冬日第一波：壁炉前固定雷霆大圆桌与三层草莓奶油蛋糕（统一暖深橡木薄影）
  if (getActiveSeason() === 'winter') {
    scene.add.ellipse(ANNIV180_CAKE_TABLE.x, ANNIV180_CAKE_TABLE.y - 3, 44, 6, 0x3b2117, 0.24).setDepth(1.6)
    fixtures.annivCake = scene.add
      .image(ANNIV180_CAKE_TABLE.x, ANNIV180_CAKE_TABLE.y, HOME_PROP_KEYS.anniv180Cake0)
      .setOrigin(0.5, 1)
      .setDepth(ANNIV180_CAKE_TABLE.y)
  }
  return fixtures
}
