import Phaser from 'phaser'
import { XMAS_ISLAND_KEYS } from '../../visual/artV2'
import type { SeasonMode } from '../../visual/season'
import { ANCIENT_TREE, GARDEN_ARCH, HOME, LAMPS, TOWER } from './island'

export interface FestivalLightPoint {
  x: number
  y: number
  rx: number
  ry: number
  bloomR: number
  strength: number
}

interface TwinkleDot {
  rect: Phaser.GameObjects.Rectangle
  phase: number
  speed: number
  baseAlpha: number
}

/** Open-clearing shoreline crook lanterns (verified clear of all tree canopies & walkable paths). */
const SHORE_LANTERNS: ReadonlyArray<readonly [number, number, boolean, boolean]> = [
  [254, 366, true, false],
  [154, 348, false, false],
  [118, 294, true, false],
  [168, 174, false, false],
  [418, 152, true, true],
  [492, 186, false, true],
  [490, 326, true, true],
  [404, 362, false, true],
]

/** Low Nordic snow-ball candle lanterns & fairy-lit frosted holly bushes weaving the winter shore. */
const SHORE_LOW_ACCENTS: ReadonlyArray<readonly [number, number, 'snow' | 'holly', boolean]> = [
  [282, 366, 'snow', true],
  [228, 366, 'holly', true],
  [184, 354, 'snow', false],
  [142, 332, 'holly', false],
  [128, 236, 'snow', true],
  [286, 134, 'snow', false],
  [332, 134, 'holly', false],
  [468, 168, 'snow', false],
  [508, 224, 'holly', true],
  [504, 286, 'snow', false],
  [464, 342, 'holly', false],
  [382, 366, 'snow', true],
]

const OAK_STAR_SPOTS: ReadonlyArray<readonly [number, number]> = [
  [ANCIENT_TREE.x - 32, ANCIENT_TREE.y - 58],
  [ANCIENT_TREE.x + 10, ANCIENT_TREE.y - 74],
  [ANCIENT_TREE.x + 34, ANCIENT_TREE.y - 50],
  [ANCIENT_TREE.x - 8, ANCIENT_TREE.y - 44],
]

const TWINKLE_COLORS = [0xfff0b2, 0xf26c64, 0x8ce09a, 0xfff8dc, 0x9cd8f4] as const

/** Static lightmap & bloom pools contributed by Phase 3D festive decorations & 180-day banner at dusk/night. */
export function getFestivalLightSpecs(season: SeasonMode): FestivalLightPoint[] {
  if (season === 'winter') {
    // 第一波 180 天雕花橡木横幅顶梁 7 盏暖灯珠夜间柔光
    return [
      { x: 398, y: 180, rx: 48, ry: 22, bloomR: 12, strength: 0.48 },
    ]
  }
  if (season !== 'winter_prep' && season !== 'christmas') return []
  if (season === 'winter_prep') {
    // 筹备过渡态：小屋左半屋檐、花圃拱门、2 盏先试亮的环岛弯钩灯、2 盏雪球灯与古树首颗星星透出柔和微光
    const prepLights: FestivalLightPoint[] = [
      { x: HOME.x - 24, y: HOME.y - 38, rx: 34, ry: 22, bloomR: 12, strength: 0.45 },
      { x: GARDEN_ARCH.x, y: GARDEN_ARCH.y - 16, rx: 28, ry: 18, bloomR: 10, strength: 0.42 },
      { x: OAK_STAR_SPOTS[0][0], y: OAK_STAR_SPOTS[0][1] + 5, rx: 20, ry: 14, bloomR: 7, strength: 0.36 },
    ]
    let litCrooks = 0
    for (const [rx, ry, inPrep, flip] of SHORE_LANTERNS) {
      if (!inPrep) continue
      if (litCrooks < 2) {
        prepLights.push({ x: rx + (flip ? -3 : 3), y: ry - 11, rx: 20, ry: 14, bloomR: 7, strength: 0.44 })
        litCrooks++
      }
    }
    let litSnow = 0
    for (const [ax, ay, kind, inPrep] of SHORE_LOW_ACCENTS) {
      if (!inPrep || kind !== 'snow') continue
      if (litSnow < 2) {
        prepLights.push({ x: ax, y: ay - 5, rx: 15, ry: 11, bloomR: 6, strength: 0.36 })
        litSnow++
      }
    }
    return prepLights
  }
  const lights: FestivalLightPoint[] = [
    { x: HOME.x, y: HOME.y - 38, rx: 56, ry: 30, bloomR: 18, strength: 0.72 },
    { x: HOME.x, y: HOME.y - 88, rx: 38, ry: 26, bloomR: 14, strength: 0.62 },
    { x: 364, y: 226, rx: 46, ry: 32, bloomR: 16, strength: 0.78 }, // outdoor Christmas pine
    { x: 298, y: 348, rx: 26, ry: 18, bloomR: 10, strength: 0.68 }, // left pier lantern pillar
    { x: 342, y: 348, rx: 26, ry: 18, bloomR: 10, strength: 0.68 }, // right pier lantern pillar
    { x: TOWER.x, y: TOWER.y - 70, rx: 26, ry: 16, bloomR: 10, strength: 0.52 },
  ]
  for (const [rx, ry, , flip] of SHORE_LANTERNS) {
    lights.push({ x: rx + (flip ? -3 : 3), y: ry - 11, rx: 24, ry: 17, bloomR: 9, strength: 0.62 })
  }
  for (const [ax, ay, kind] of SHORE_LOW_ACCENTS) {
    lights.push({
      x: ax,
      y: ay - 5,
      rx: kind === 'snow' ? 18 : 16,
      ry: kind === 'snow' ? 13 : 12,
      bloomR: kind === 'snow' ? 7 : 6,
      strength: kind === 'snow' ? 0.54 : 0.42,
    })
  }
  return lights
}

/**
 * Phase 3D Main Island festive decoration layer:
 * - Zero overhead in 'default' season.
 * - 'winter_prep': half-hung eaves garland PNG, leaning ladder, decor crate, half snowman & 4 unlit shoreline posts.
 * - 'christmas': full standalone PNG garlands, outdoor Christmas pine, completed snowman, sleigh,
 *   streetlamp bows, pier pillars, Ancient Oak stars, and cohesive shoreline crook lanterns / snow lanterns / holly bushes.
 */
export class IslandFestivalDecor {
  private objects: Phaser.GameObjects.GameObject[] = []
  private twinkles: TwinkleDot[] = []

  constructor(private scene: Phaser.Scene, private season: SeasonMode) {
    if (season !== 'winter_prep' && season !== 'christmas') return
    this.build()
  }

  private addShadow(cx: number, cy: number, w: number, h: number, alpha = 0.26): void {
    const sh = this.scene.add.ellipse(cx, cy, w, h, 0x6486ac, alpha).setDepth(1)
    this.objects.push(sh)
  }

  private placeImg(
    x: number, y: number, key: string, depth: number, ox = 0.5, oy = 1, flipX = false,
  ): Phaser.GameObjects.Image {
    const img = this.scene.add.image(x, y, key).setOrigin(ox, oy).setDepth(depth).setFlipX(flipX)
    this.objects.push(img)
    return img
  }

  private addTwinkle(x: number, y: number, _depth: number, colorIdx: number, baseAlpha = 0.92): void {
    // Sits right alongside IslandLighting.nightEmissives (depth 5060) so true bulb/flame pixels
    // glow crisply above the night MULTIPLY veil while staying alpha=0 during daytime.
    const rect = this.scene.add.rectangle(
      Math.round(x), Math.round(y), 2, 2, TWINKLE_COLORS[colorIdx % TWINKLE_COLORS.length], 0,
    ).setDepth(5062)
    this.objects.push(rect)
    this.twinkles.push({
      rect,
      phase: colorIdx * 1.37,
      speed: 0.0024 + (colorIdx % 4) * 0.0005,
      baseAlpha,
    })
  }

  private build(): void {
    const eaveY = HOME.y - 44
    // Door wreath centered cleanly on upper oak lintel above door glass panes
    this.placeImg(HOME.x, HOME.y - 33, XMAS_ISLAND_KEYS.doorWreath, HOME.y + 2, 0.5, 0.5)
    this.placeImg(GARDEN_ARCH.x, GARDEN_ARCH.y - 20, XMAS_ISLAND_KEYS.archGarland, GARDEN_ARCH.y + 2, 0.5, 0)

    // Shoreline crook lanterns (4 installed in winter_prep with 2 softly test-lit; all 8 glowing in christmas)
    let prepLitCrooks = 0
    SHORE_LANTERNS.forEach(([rx, ry, inPrep, flip], i) => {
      if (this.season === 'christmas' || inPrep) {
        this.addShadow(rx + 1, ry + 1, 12, 4)
        this.placeImg(rx, ry, XMAS_ISLAND_KEYS.shoreLantern, ry, 0.5, 1, flip)
        if (this.season === 'christmas') {
          this.addTwinkle(rx + (flip ? -3 : 3), ry - 11, ry + 0.5, 0, 0.88)
        } else if (prepLitCrooks < 2) {
          this.addTwinkle(rx + (flip ? -3 : 3), ry - 11, ry + 0.5, 0, 0.64)
          prepLitCrooks++
        }
      }
      void i
    })

    if (this.season === 'winter_prep') {
      this.placeImg(HOME.x, eaveY, XMAS_ISLAND_KEYS.eavesGarlandPrep, HOME.y + 3, 0.5, 0)
      this.addShadow(HOME.x + 41, HOME.y + 4, 14, 5)
      this.placeImg(HOME.x + 41, HOME.y + 4, XMAS_ISLAND_KEYS.ladder, HOME.y + 4)
      this.addShadow(HOME.x - 42, HOME.y + 13, 22, 6)
      this.placeImg(HOME.x - 42, HOME.y + 13, XMAS_ISLAND_KEYS.decorCrate, HOME.y + 13)
      this.addShadow(290, 319, 18, 6)
      this.placeImg(290, 319, XMAS_ISLAND_KEYS.snowmanPrep, 319)

      // 过渡态码头左侧先立好一根灯柱（尚未接电），圣诞再双柱齐亮
      this.addShadow(298, 366, 13, 5)
      this.placeImg(298, 366, XMAS_ISLAND_KEYS.pierPost, 366)

      // 过渡态古树先挂起 2 颗星（首颗试亮微光，第二颗待接电）
      OAK_STAR_SPOTS.slice(0, 2).forEach(([sx, sy], idx) => {
        this.placeImg(sx, sy, XMAS_ISLAND_KEYS.oakStar, ANCIENT_TREE.y + 25, 0.5, 0.2)
        if (idx === 0) {
          this.addTwinkle(sx, sy + 5, ANCIENT_TREE.y + 26, 0, 0.66)
        }
      })

      // 过渡态岸线先铺设 5 处雪球烛灯/冬青簇（其中 2 盏雪球灯先试亮微光）
      let prepLitSnow = 0
      SHORE_LOW_ACCENTS.forEach(([ax, ay, kind, inPrep]) => {
        if (!inPrep) return
        if (kind === 'snow') {
          this.addShadow(ax + 1, ay + 1, 11, 4)
          this.placeImg(ax, ay, XMAS_ISLAND_KEYS.snowLantern, ay)
          if (prepLitSnow < 2) {
            this.addTwinkle(ax, ay - 5, ay + 0.5, 0, 0.62)
            prepLitSnow++
          }
        } else {
          this.addShadow(ax + 1, ay + 1, 16, 5)
          this.placeImg(ax, ay, XMAS_ISLAND_KEYS.hollyBush, ay)
        }
      })

      // Subtle twinkle only on the already-hung left half of cottage eaves
      for (let i = 0; i < 6; i++) {
        this.addTwinkle(HOME.x - 48 + i * 11, eaveY + 8, HOME.y + 4, i, 0.82)
      }
      return
    }

    // Full Christmas Makeover!
    this.placeImg(HOME.x, eaveY, XMAS_ISLAND_KEYS.eavesGarlandFull, HOME.y + 3, 0.5, 0)
    this.placeImg(HOME.x, HOME.y - 107, XMAS_ISLAND_KEYS.gableGarland, HOME.y + 3, 0.5, 0)
    this.placeImg(TOWER.x, TOWER.y - 75, XMAS_ISLAND_KEYS.towerGarland, TOWER.y + 2, 0.5, 0)

    this.addShadow(366, 246, 28, 8, 0.28)
    this.placeImg(364, 246, XMAS_ISLAND_KEYS.outdoorTree, 246)
    this.addShadow(290, 319, 18, 6)
    this.placeImg(290, 319, XMAS_ISLAND_KEYS.snowmanFull, 319)
    this.addShadow(HOME.x - 46, HOME.y + 15, 24, 6)
    this.placeImg(HOME.x - 46, HOME.y + 15, XMAS_ISLAND_KEYS.giftSled, HOME.y + 15)

    for (const [lx, ly] of LAMPS) {
      this.placeImg(lx, ly - 12, XMAS_ISLAND_KEYS.lampBow, ly + 0.5)
    }
    for (const px0 of [298, 342]) {
      this.addShadow(px0, 366, 13, 5)
      this.placeImg(px0, 366, XMAS_ISLAND_KEYS.pierPost, 366)
      this.addTwinkle(px0, 349, 367, 0, 0.9)
    }
    OAK_STAR_SPOTS.forEach(([sx, sy], i) => {
      this.placeImg(sx, sy, XMAS_ISLAND_KEYS.oakStar, ANCIENT_TREE.y + 25, 0.5, 0.2)
      this.addTwinkle(sx, sy + 5, ANCIENT_TREE.y + 26, i * 2, 0.9)
    })
    SHORE_LOW_ACCENTS.forEach(([ax, ay, kind], i) => {
      if (kind === 'snow') {
        this.addShadow(ax + 1, ay + 1, 11, 4)
        this.placeImg(ax, ay, XMAS_ISLAND_KEYS.snowLantern, ay)
        this.addTwinkle(ax, ay - 5, ay + 0.5, 0, 0.86)
      } else {
        this.addShadow(ax + 1, ay + 1, 16, 5)
        this.placeImg(ax, ay, XMAS_ISLAND_KEYS.hollyBush, ay)
        this.addTwinkle(ax - 2, ay - 6, ay + 0.5, i, 0.78)
        this.addTwinkle(ax + 3, ay - 7, ay + 0.5, i + 1, 0.78)
      }
    })
    // Crisp emissive night twinkle dots layered over garland bulbs & Christmas pine
    for (let i = 0; i < 10; i++) {
      this.addTwinkle(HOME.x - 50 + i * 11, eaveY + 7 + (i % 2), HOME.y + 4, i)
    }
    for (let i = 0; i < 5; i++) {
      const lx = HOME.x - 22 + i * 11
      const ly = HOME.y - 84 - (2 - Math.abs(i - 2)) * 9
      this.addTwinkle(lx, ly, HOME.y + 4, i + 2)
    }
    this.addTwinkle(364, 206, 247, 0, 0.95) // outdoor pine star topper
    this.addTwinkle(359, 226, 247, 1, 0.88)
    this.addTwinkle(369, 232, 247, 3, 0.88)
    this.addTwinkle(GARDEN_ARCH.x - 10, GARDEN_ARCH.y - 13, GARDEN_ARCH.y + 3, 1, 0.85)
    this.addTwinkle(GARDEN_ARCH.x + 10, GARDEN_ARCH.y - 13, GARDEN_ARCH.y + 3, 2, 0.85)
  }

  update(timeMs: number, lampStrength: number, reducedMotion: boolean): void {
    if (!this.twinkles.length) return
    if (lampStrength <= 0.04) {
      for (const tw of this.twinkles) tw.rect.setAlpha(0)
      return
    }
    for (const tw of this.twinkles) {
      const wave = reducedMotion ? 0.85 : 0.62 + 0.38 * Math.sin(timeMs * tw.speed + tw.phase)
      tw.rect.setAlpha(tw.baseAlpha * wave * lampStrength)
    }
  }

  destroy(): void {
    for (const obj of this.objects) obj.destroy()
    this.objects = []
    this.twinkles = []
  }
}
