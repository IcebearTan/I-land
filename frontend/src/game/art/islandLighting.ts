import Phaser from 'phaser'
import { COTTAGE_META } from './cottage'
import { ANCIENT_TREE, GARDEN_ARCH, HOME, LAMPS, landDistance, TOWER, WORLD } from './island'
import { getFestivalLightSpecs } from './islandFestivalDecor'
import type { SeasonMode } from '../../visual/season'
import {
  ANCIENT_TREE_NIGHT_LIGHTS,
  buildSeaBeamGlints,
  buildSeaStarReflections,
  NIGHT_MICRO_LAMPS,
  placeIslandNightProps,
  type SeaGlintSpec,
  type SeaStarSpec,
} from './islandNightProps'

export interface IslandLightState {
  hour: number
  timeMs: number
  towerColor: number
  studyRoofLit: boolean
  reducedMotion: boolean
}

const LW = WORLD.width / 2 // 320 (0.5x static lightmap baked ONLY on minute/state change!)
const LH = WORLD.height / 2 // 240
const S = 0.5
const LIGHTMAP_KEY = 'island-lightmap-v3'
const BLOOM_KEY = 'island-bloom-v3'
const BEAM_SPRITE_KEY = 'lighthouse-beam-gpu-v1'
const SEA_PATCH_KEY = 'lighthouse-sea-patch-gpu-v1'
const SHIMMER_KEY = 'island-water-shimmer-gpu-v1'

const LAND_AMBIENT_STOPS: ReadonlyArray<{ h: number; rgb: readonly [number, number, number] }> = [
  { h: 0, rgb: [112, 108, 158] },    // cozy warm twilight-lavender indigo (#706c9e)
  { h: 5, rgb: [116, 112, 162] },
  { h: 6.4, rgb: [232, 196, 210] },  // soft rose-peach dawn
  { h: 7.8, rgb: [255, 249, 240] },
  { h: 8.5, rgb: [255, 255, 255] },  // pure crisp daytime
  { h: 16.0, rgb: [255, 255, 255] },
  { h: 17.6, rgb: [250, 210, 168] }, // warm honey golden hour
  { h: 18.8, rgb: [204, 162, 176] }, // romantic twilight rose
  { h: 19.8, rgb: [134, 128, 174] }, // gentle dusk violet
  { h: 20.6, rgb: [112, 108, 158] }, // velvety starry night
  { h: 24, rgb: [112, 108, 158] },
]

const WINTER_LAND_AMBIENT_STOPS: ReadonlyArray<{ h: number; rgb: readonly [number, number, number] }> = [
  { h: 0, rgb: [104, 116, 170] },    // crisp velvety snow-night sapphire indigo
  { h: 5, rgb: [110, 120, 174] },
  { h: 6.4, rgb: [232, 200, 218] },  // pale rose-frost dawn
  { h: 7.8, rgb: [252, 248, 246] },
  { h: 8.5, rgb: [248, 250, 255] },  // crisp bright winter daylight
  { h: 15.8, rgb: [248, 250, 255] },
  { h: 17.3, rgb: [246, 202, 178] }, // winter apricot low-sun golden hour
  { h: 18.6, rgb: [188, 158, 194] }, // snowy lilac twilight
  { h: 19.7, rgb: [122, 130, 180] }, // cool dusk blue
  { h: 20.6, rgb: [104, 116, 170] }, // starry snow night
  { h: 24, rgb: [104, 116, 170] },
]

const FIREFLY_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [148, 266], [176, 286], [194, 256], [162, 304],
  [214, 154], [254, 138], [312, 146], [358, 166],
  [ANCIENT_TREE.x - 32, ANCIENT_TREE.y - 16],
  [ANCIENT_TREE.x + 26, ANCIENT_TREE.y - 24],
  [ANCIENT_TREE.x - 6, ANCIENT_TREE.y + 12],
  [ANCIENT_TREE.x + 36, ANCIENT_TREE.y - 54],
  [364, 296], [392, 314], [418, 246], [234, 326],
]

const SEA_PATCH_DISTS = [92, 168, 252, 322] as const

interface Firefly {
  sprite: Phaser.GameObjects.Rectangle
  bx: number; by: number; phase: number; rx: number; ry: number; speed: number
}
interface LiveGlint { spec: SeaGlintSpec; sprite: Phaser.GameObjects.Rectangle }
interface LiveStar { spec: SeaStarSpec; sprite: Phaser.GameObjects.Rectangle }

function ambientAtHour(hour: number, winter = false): [number, number, number] {
  const h = ((hour % 24) + 24) % 24
  const stops = winter ? WINTER_LAND_AMBIENT_STOPS : LAND_AMBIENT_STOPS
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1]
    if (h >= a.h && h <= b.h) {
      const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h)
      return [
        Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t),
        Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t),
        Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t),
      ]
    }
  }
  return [255, 255, 255]
}

function winterSunWeight(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h < 7.2 || h > 16.8) return 0
  return Math.sin(((h - 7.2) / 9.6) * Math.PI)
}

export function islandLampStrength(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h < 5.2 || h >= 20.0) return 1
  if (h < 7.6) return 1 - (h - 5.2) / 2.4
  if (h < 17.0) return 0
  return (h - 17.0) / 3.0
}

function duskGlowWeight(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h >= 16.5 && h <= 19.3) return Math.sin(((h - 16.5) / 2.8) * Math.PI)
  if (h >= 5.5 && h <= 8.0) return Math.sin(((h - 5.5) / 2.5) * Math.PI) * 0.75
  return 0
}

function unpackRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff]
}

function addRadial(
  ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, inner: string, mid: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx)
  g.addColorStop(0, inner)
  g.addColorStop(0.46, mid)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Bake 3 reusable white-alpha GPU textures ONCE (zero runtime Canvas2D redraws!). */
function ensureGpuLightSprites(scene: Phaser.Scene): void {
  if (!scene.textures.exists(BEAM_SPRITE_KEY)) {
    // 14-step Gaussian volumetric lighthouse air shaft baked horizontally (+X, origin 0, 0.5)
    const tex = scene.textures.createCanvas(BEAM_SPRITE_KEY, 340, 148)!
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const ctx = tex.getContext()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 1; i <= 14; i++) {
      const t = i / 14
      const x = 10 + t * 290
      const r = 8 + x * 0.17
      const a = Math.pow(1 - t * 0.8, 1.35) * 0.24
      addRadial(ctx, x, 74, r, r * 0.78, `rgba(255,255,255,${a})`, `rgba(255,255,255,${a * 0.36})`)
    }
    tex.refresh()
  }
  if (!scene.textures.exists(SEA_PATCH_KEY)) {
    // Flat horizontal ocean-surface illumination pool (tinted live by towerColor)
    const tex = scene.textures.createCanvas(SEA_PATCH_KEY, 160, 72)!
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const ctx = tex.getContext()
    addRadial(ctx, 80, 36, 76, 32, 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0.38)')
    tex.refresh()
  }
  if (!scene.textures.exists(SHIMMER_KEY)) {
    // Warm dock-water shimmer & lantern pulse sprite
    const tex = scene.textures.createCanvas(SHIMMER_KEY, 64, 64)!
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const ctx = tex.getContext()
    addRadial(ctx, 32, 32, 30, 30, 'rgba(255,216,134,0.85)', 'rgba(255,168,82,0.30)')
    tex.refresh()
  }
}

/**
 * Zero-stutter 60FPS Pure-GPU WebGL Lighting Engine for the Main Island:
 * - Static lights (ambient twilight, 3 streetlamps, 5 micro-lanterns, cottage hearth/attic, tower steps)
 *   are baked into MULTIPLY/ADD CanvasTextures ONLY when hour/study/color changes (0 uploads/sec at runtime!).
 * - All animated elements (silky 60FPS Gaussian lighthouse beam, sea-surface illumination patches,
 *   64 beam-lit wave glints, dock water reflection, sea stars & fireflies) run 100% as GPU quads!
 */
export class IslandLighting {
  private readonly lightTex: Phaser.Textures.CanvasTexture
  private readonly bloomTex: Phaser.Textures.CanvasTexture
  private readonly lightImg: Phaser.GameObjects.Image
  private readonly bloomImg: Phaser.GameObjects.Image
  private readonly nightEmissives: Phaser.GameObjects.Container
  private readonly studyEmissives: Phaser.GameObjects.Container
  private readonly towerGlass: Phaser.GameObjects.Rectangle
  private readonly beamAirSprite: Phaser.GameObjects.Image
  private readonly beamLiftSprite: Phaser.GameObjects.Image
  private readonly seaPatches: Phaser.GameObjects.Image[] = []
  private readonly dockShimmerA: Phaser.GameObjects.Image
  private readonly dockShimmerB: Phaser.GameObjects.Image
  private readonly fireflies: Firefly[] = []
  private readonly seaGlints: LiveGlint[] = []
  private readonly seaStars: LiveStar[] = []
  private lastStaticKey = ''

  private readonly winter: boolean

  constructor(private readonly scene: Phaser.Scene, initialTowerColor: number, private readonly season: SeasonMode = 'default') {
    this.winter = season !== 'default'
    placeIslandNightProps(scene)
    ensureGpuLightSprites(scene)
    this.lightTex = this.ensureCanvas(LIGHTMAP_KEY)
    this.bloomTex = this.ensureCanvas(BLOOM_KEY)

    this.lightImg = scene.add.image(0, 0, LIGHTMAP_KEY)
      .setOrigin(0).setScale(2).setDepth(5000).setBlendMode(Phaser.BlendModes.MULTIPLY)

    // Dynamic sea-surface illumination patches (SCREEN blend lifts dark ocean cleanly without clipping sand!)
    for (let i = 0; i < SEA_PATCH_DISTS.length; i++) {
      const patch = scene.add.image(TOWER.x, TOWER.y, SEA_PATCH_KEY)
        .setOrigin(0.5)
        .setDepth(5052)
        .setTint(initialTowerColor)
        .setBlendMode(Phaser.BlendModes.SCREEN)
        .setAlpha(0)
      this.seaPatches.push(patch)
    }

    // Crisp pixel-exact emissive layer above MULTIPLY shadow
    this.nightEmissives = scene.add.container(0, 0).setDepth(5060).setAlpha(0)
    for (const [x, y] of LAMPS) {
      this.nightEmissives.add(scene.add.rectangle(x + 0.5, y - 30.5, 5, 7, 0xffdf96))
      this.nightEmissives.add(scene.add.rectangle(x + 0.5, y - 30.5, 1, 7, 0x8a5a38))
    }
    for (const m of Object.values(NIGHT_MICRO_LAMPS)) {
      this.nightEmissives.add(scene.add.rectangle(m.lightX, m.lightY, 3, 3, 0xffe49e))
    }
    // 西侧花圃花棚三颗暖色小串灯（夜晚自动点亮）
    for (const bx of [GARDEN_ARCH.x - 10, GARDEN_ARCH.x, GARDEN_ARCH.x + 10]) {
      this.nightEmissives.add(scene.add.rectangle(bx, GARDEN_ARCH.y - 15, 3, 2, 0xffe69c))
      this.nightEmissives.add(scene.add.rectangle(bx, GARDEN_ARCH.y - 15, 1, 1, 0xfffaf0))
    }
    // 百年古树枝间微光星点（白天完全隐形，黄昏/夜晚亮起柔和暖金微光）
    for (const [lx, ly, warm] of ANCIENT_TREE_NIGHT_LIGHTS) {
      this.nightEmissives.add(scene.add.rectangle(lx, ly, 2, 2, warm ? 0xffe094 : 0xfff2c2))
      this.nightEmissives.add(scene.add.rectangle(lx, ly, 1, 1, 0xfffdf2))
    }
    for (const win of COTTAGE_META.floorWindows) {
      const wx = HOME.x + win.dx, wy = HOME.y + win.dy
      this.nightEmissives.add(scene.add.rectangle(wx, wy, win.w, win.h, 0xffd98a))
      this.nightEmissives.add(scene.add.rectangle(wx, wy, 2, win.h, 0x8a5a38))
      this.nightEmissives.add(scene.add.rectangle(wx, wy, win.w, 2, 0x8a5a38))
    }
    for (const pane of COTTAGE_META.doorPanes) {
      this.nightEmissives.add(scene.add.rectangle(HOME.x + pane.dx, HOME.y + pane.dy, pane.w, pane.h, 0xffd98a, 0.88))
    }
    this.nightEmissives.add(
      scene.add.rectangle(HOME.x + COTTAGE_META.porchLamp.dx, HOME.y + COTTAGE_META.porchLamp.dy, 2, 3, 0xfff3c4),
    )
    const aw = COTTAGE_META.atticWindow
    const awX = HOME.x + aw.dx, awY = HOME.y + aw.dy
    this.nightEmissives.add(scene.add.rectangle(awX, awY, aw.w, aw.h, 0xffd98a, 0.62))
    for (const mx of aw.mullionsX) this.nightEmissives.add(scene.add.rectangle(awX + mx, awY, 1, aw.h, 0x6e4529))
    this.nightEmissives.add(scene.add.rectangle(awX, HOME.y + aw.transomY, aw.w, 1, 0x6e4529))
    this.towerGlass = scene.add.rectangle(TOWER.x, TOWER.y - 84, 14, 15, initialTowerColor)
    this.nightEmissives.add(this.towerGlass)
    this.nightEmissives.add(scene.add.rectangle(TOWER.x, TOWER.y - 84, 2, 15, 0x454b57))
    this.nightEmissives.add(scene.add.rectangle(TOWER.x, TOWER.y - 50, 4, 6, 0xffd98a, 0.92))
    this.nightEmissives.add(scene.add.rectangle(TOWER.x, TOWER.y - 20, 2, 2, 0xffd98a, 0.88))
    this.nightEmissives.add(scene.add.rectangle(TOWER.x + 9.5, TOWER.y - 22, 1, 2, 0xfff3c4))

    // 2F Starlight Attic Study active emissives (day OR night!)
    this.studyEmissives = scene.add.container(0, 0).setDepth(5065).setVisible(false)
    this.studyEmissives.add(scene.add.rectangle(awX, awY, aw.w, aw.h, 0xffdc8f))
    this.studyEmissives.add(scene.add.rectangle(awX - 7, awY + 3, 5, 4, 0x73c9a2, 0.72))
    this.studyEmissives.add(scene.add.rectangle(awX + 7, awY + 3, 5, 4, 0x73c9a2, 0.72))
    for (const mx of aw.mullionsX) this.studyEmissives.add(scene.add.rectangle(awX + mx, awY, 1, aw.h, 0x6e4529))
    this.studyEmissives.add(scene.add.rectangle(awX, HOME.y + aw.transomY, aw.w, 1, 0x6e4529))
    const skX = HOME.x + COTTAGE_META.skylight.dx, skY = HOME.y + COTTAGE_META.skylight.dy
    this.studyEmissives.add(scene.add.ellipse(skX, skY, 6, 6, 0xffdc8f))
    this.studyEmissives.add(scene.add.rectangle(skX, skY, 1, 6, 0x6e4529))
    this.studyEmissives.add(scene.add.rectangle(skX, skY, 6, 1, 0x6e4529))

    // Pure-GPU ocean wave specular glints & deep-sea starlight reflections
    for (const spec of buildSeaBeamGlints()) {
      const sprite = scene.add.rectangle(spec.x, spec.y, spec.w, 1, initialTowerColor, 0)
        .setDepth(5070).setBlendMode(Phaser.BlendModes.ADD)
      this.seaGlints.push({ spec, sprite })
    }
    for (const spec of buildSeaStarReflections()) {
      const sprite = scene.add.rectangle(spec.x, spec.y, spec.big ? 2 : 1, 1, 0xdfe9ff, 0)
        .setDepth(5068).setBlendMode(Phaser.BlendModes.ADD)
      this.seaStars.push({ spec, sprite })
    }

    // Static volumetric bloom layer + Pure-GPU animated lighthouse beam & dock water shimmer!
    this.bloomImg = scene.add.image(0, 0, BLOOM_KEY)
      .setOrigin(0).setScale(2).setDepth(5120).setBlendMode(Phaser.BlendModes.ADD)

    this.beamLiftSprite = scene.add.image(TOWER.x, TOWER.y - 84, BEAM_SPRITE_KEY)
      .setOrigin(0, 0.5).setDepth(5054).setTint(initialTowerColor).setBlendMode(Phaser.BlendModes.SCREEN).setAlpha(0)
    this.beamAirSprite = scene.add.image(TOWER.x, TOWER.y - 84, BEAM_SPRITE_KEY)
      .setOrigin(0, 0.5).setDepth(5122).setTint(initialTowerColor).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0)

    this.dockShimmerA = scene.add.image(336, 444, SHIMMER_KEY)
      .setScale(0.9, 1.05).setDepth(5121).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0)
    this.dockShimmerB = scene.add.image(342, 404, SHIMMER_KEY)
      .setScale(1.05, 0.65).setDepth(5121).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0)

    FIREFLY_ANCHORS.forEach(([bx, by], i) => {
      const moteColor = this.winter
        ? (i % 2 === 0 ? 0xdcf0ff : 0xfff2cc)
        : (i % 2 === 0 ? 0xffe699 : 0xd8f29e)
      const sprite = scene.add.rectangle(bx, by, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, moteColor, 0)
        .setDepth(5130).setBlendMode(Phaser.BlendModes.ADD)
      this.fireflies.push({
        sprite, bx, by, phase: i * 1.17, rx: 6 + (i % 4) * 3, ry: 4 + (i % 3) * 2, speed: 0.00055 + (i % 4) * 0.00014,
      })
    })
  }

  private ensureCanvas(key: string): Phaser.Textures.CanvasTexture {
    const tex = this.scene.textures.exists(key)
      ? (this.scene.textures.get(key) as Phaser.Textures.CanvasTexture)
      : this.scene.textures.createCanvas(key, LW, LH)!
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    return tex
  }

  setTowerColor(hex: number): void {
    this.towerGlass.setFillStyle(hex)
    this.beamAirSprite.setTint(hex)
    this.beamLiftSprite.setTint(hex)
    for (const p of this.seaPatches) p.setTint(hex)
    for (const g of this.seaGlints) g.sprite.setFillStyle(hex)
    this.lastStaticKey = ''
  }

  update(state: IslandLightState, force = false): void {
    const lamp = islandLampStrength(state.hour)
    const dusk = duskGlowWeight(state.hour)
    const winterSun = this.winter ? winterSunWeight(state.hour) : 0
    const [ar, ag, ab] = ambientAtHour(state.hour, this.winter)
    const needsTint = ar < 254 || ag < 254 || ab < 254
    const needsBloom = lamp > 0.02 || dusk > 0.02 || winterSun > 0.02 || state.studyRoofLit

    this.lightImg.setVisible(needsTint)
    this.bloomImg.setVisible(needsBloom)
    this.nightEmissives.setAlpha(lamp)
    this.studyEmissives.setVisible(state.studyRoofLit)

    // 1. Re-bake STATIC lightmaps ONLY when ambient/lamp/study/towerColor actually changes (~once every few minutes!)
    if (needsTint || needsBloom) {
      const staticKey = `${this.season}:${ar}:${ag}:${ab}:${Math.round(lamp * 40)}:${Math.round(dusk * 20)}:${Math.round(winterSun * 10)}:${state.towerColor}:${state.studyRoofLit ? 1 : 0}`
      if (force || staticKey !== this.lastStaticKey) {
        this.lastStaticKey = staticKey
        if (needsTint) this.paintStaticLightmap(ar, ag, ab, lamp, state)
        if (needsBloom) this.paintStaticBloom(lamp, dusk, winterSun, state)
      }
    }

    // 2. Pure-GPU 60FPS animations (ZERO Canvas2D redraws, ZERO gl.texImage2D uploads!)
    if (lamp <= 0.02) {
      this.beamAirSprite.setAlpha(0)
      this.beamLiftSprite.setAlpha(0)
      this.dockShimmerA.setAlpha(0)
      this.dockShimmerB.setAlpha(0)
      for (const p of this.seaPatches) p.setAlpha(0)
      for (const g of this.seaGlints) g.sprite.setAlpha(0)
      for (const st of this.seaStars) st.sprite.setAlpha(0)
      for (const f of this.fireflies) f.sprite.setAlpha(0)
      return
    }

    const beamAngle = state.reducedMotion ? 0.55 : Math.sin(state.timeMs * 0.00052) * 0.92 + 0.42
    const cos = Math.cos(beamAngle), sin = Math.sin(beamAngle)
    const perspDx = cos, perspDy = sin * 0.65
    const screenAngle = Math.atan2(perspDy, perspDx)
    const lenScale = Math.hypot(perspDx, perspDy)

    // Silky 60FPS volumetric air-beam rotation
    this.beamLiftSprite.setRotation(screenAngle).setScale(lenScale * 1.04, 0.92).setAlpha(0.36 * lamp)
    this.beamAirSprite.setRotation(screenAngle).setScale(lenScale * 1.06, 1.0).setAlpha(0.46 * lamp)

    // Real ocean-surface illumination patches moving smoothly across the water!
    for (let i = 0; i < SEA_PATCH_DISTS.length; i++) {
      const dist = SEA_PATCH_DISTS[i]
      const wx = TOWER.x + cos * dist
      const wy = (TOWER.y - 36) + sin * dist * 0.68 + 14
      const onSea = landDistance(wx, wy) > 0.99
      const fade = 1 - i * 0.14
      const sx = (0.78 + i * 0.24) * (onSea ? 1.18 : 0.72)
      const sy = (0.66 + i * 0.16) * (onSea ? 0.95 : 0.62)
      const alpha = (onSea ? 0.56 : 0.16) * fade * lamp
      this.seaPatches[i].setPosition(wx, wy).setScale(sx, sy).setAlpha(alpha)
    }

    // Swaying dock harbor water reflections
    const shimmer = state.reducedMotion ? 0 : Math.sin(state.timeMs * 0.0022) * 3
    const breath = state.reducedMotion ? 1 : 0.9 + Math.sin(state.timeMs * 0.0038) * 0.1
    this.dockShimmerA.setPosition(336 + shimmer, 444).setAlpha(0.28 * lamp * breath)
    this.dockShimmerB.setPosition(342 - shimmer * 0.7, 404).setAlpha(0.18 * lamp * breath)

    // Beam-lit ocean wave specular glints
    const ox = TOWER.x, oy = TOWER.y - 30
    for (const g of this.seaGlints) {
      const dx = g.spec.x - ox, dy = (g.spec.y - oy) / 0.68
      const dist = Math.hypot(dx, dy)
      if (dist < 42 || dist > 335) { g.sprite.setAlpha(0); continue }
      let da = Math.atan2(dy, dx) - beamAngle
      while (da > Math.PI) da -= Math.PI * 2
      while (da < -Math.PI) da += Math.PI * 2
      if (Math.abs(da) >= 0.28) { g.sprite.setAlpha(0); continue }
      const angFactor = Math.pow(1 - Math.abs(da) / 0.28, 1.45)
      const distFactor = Math.sin(Math.min(1, (dist - 42) / 293) * Math.PI * 0.85 + 0.15)
      const wavePulse = state.reducedMotion ? 0.85 : 0.55 + Math.sin(state.timeMs * 0.0055 + g.spec.phase) * 0.45
      if (!state.reducedMotion) g.sprite.setX(Math.round(g.spec.x + Math.sin(state.timeMs * 0.002 + g.spec.phase) * 2))
      g.sprite.setAlpha(Math.min(1, angFactor * distFactor * wavePulse * 0.95 * lamp))
    }

    // Deep-sea twinkling starlight reflections & fireflies
    for (const st of this.seaStars) {
      if (lamp <= 0.25) { st.sprite.setAlpha(0); continue }
      const tw = state.reducedMotion ? 0.55 : 0.28 + Math.pow(Math.sin(state.timeMs * 0.0014 + st.spec.phase) * 0.5 + 0.5, 2) * 0.55
      st.sprite.setAlpha(tw * Math.min(1, (lamp - 0.25) / 0.5))
    }
    for (const f of this.fireflies) {
      if (lamp <= 0.15 || state.reducedMotion) { f.sprite.setAlpha(0); continue }
      const t = state.timeMs * f.speed + f.phase
      f.sprite.setPosition(Math.round(f.bx + Math.sin(t) * f.rx), Math.round(f.by + Math.cos(t * 1.35) * f.ry))
      f.sprite.setAlpha(Math.pow(Math.sin(t * 2.2) * 0.5 + 0.5, 2) * 0.82 * Math.min(1, (lamp - 0.15) / 0.5))
    }
  }

  private paintStaticLightmap(ar: number, ag: number, ab: number, lamp: number, state: IslandLightState): void {
    const ctx = this.lightTex.getContext()
    ctx.globalCompositeOperation = 'source-over'
    const seaR = Math.round(ar * 0.64), seaG = Math.round(ag * 0.72), seaB = Math.round(ab * 0.86)
    ctx.fillStyle = `rgb(${seaR},${seaG},${seaB})`
    ctx.fillRect(0, 0, LW, LH)
    ctx.save()
    ctx.translate(WORLD.cx * S, WORLD.cy * S)
    ctx.scale(1, WORLD.ry / WORLD.rx)
    const landGrad = ctx.createRadialGradient(0, 0, 20, 0, 0, WORLD.rx * S * 1.18)
    landGrad.addColorStop(0, `rgb(${Math.min(255, ar + 14)},${Math.min(255, ag + 10)},${ab})`)
    landGrad.addColorStop(0.68, `rgb(${ar},${ag},${ab})`)
    landGrad.addColorStop(1, `rgb(${seaR},${seaG},${seaB})`)
    ctx.fillStyle = landGrad
    ctx.beginPath()
    ctx.arc(0, 0, WORLD.rx * S * 1.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    if (lamp <= 0.01 && !state.studyRoofLit) { this.lightTex.refresh(); return }
    ctx.globalCompositeOperation = 'lighter'

    if (lamp > 0.01) {
      addRadial(ctx, 295 * S, 248 * S, 138, 92, `rgba(210, 152, 108, ${0.24 * lamp})`, `rgba(176, 126, 98, ${0.1 * lamp})`)
      const lA = 0.76 * lamp
      for (const [x, y] of LAMPS) {
        addRadial(ctx, x * S, (y - 4) * S, 42, 28, `rgba(255, 208, 134, ${lA})`, `rgba(222, 150, 86, ${lA * 0.46})`)
        addRadial(ctx, x * S, (y - 30) * S, 22, 18, `rgba(255, 224, 152, ${lA * 0.82})`, `rgba(214, 150, 88, ${lA * 0.34})`)
      }
      const mA = 0.64 * lamp
      addRadial(ctx, NIGHT_MICRO_LAMPS.dockPost.lightX * S, NIGHT_MICRO_LAMPS.dockPost.lightY * S, 34, 24, `rgba(255, 206, 132, ${mA})`, `rgba(212, 144, 84, ${mA * 0.42})`)
      addRadial(ctx, 320 * S, 396 * S, 28, 26, `rgba(255, 204, 130, ${0.42 * lamp})`, `rgba(196, 138, 84, ${0.18 * lamp})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.picnicCandle.lightX * S, NIGHT_MICRO_LAMPS.picnicCandle.lightY * S, 30, 22, `rgba(255, 204, 134, ${mA * 0.72})`, `rgba(214, 148, 88, ${mA * 0.34})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.gardenNorth.lightX * S, NIGHT_MICRO_LAMPS.gardenNorth.lightY * S, 36, 26, `rgba(255, 212, 142, ${mA * 0.85})`, `rgba(210, 148, 92, ${mA * 0.38})`)
      addRadial(ctx, GARDEN_ARCH.x * S, (GARDEN_ARCH.y - 6) * S, 38, 22, `rgba(255, 216, 148, ${mA * 0.72})`, `rgba(214, 152, 92, ${mA * 0.30})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.gardenSouth.lightX * S, NIGHT_MICRO_LAMPS.gardenSouth.lightY * S, 38, 28, `rgba(255, 212, 142, ${mA * 0.88})`, `rgba(210, 148, 92, ${mA * 0.38})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.benchLantern.lightX * S, NIGHT_MICRO_LAMPS.benchLantern.lightY * S, 36, 25, `rgba(255, 210, 138, ${mA * 0.9})`, `rgba(214, 148, 88, ${mA * 0.4})`)
      // 百年古橡树树荫与树冠柔暖光源：根畔灯罐照亮盘根树荫，枝下提灯与枝间微光轻拂树冠
      addRadial(ctx, (ANCIENT_TREE.x + 10) * S, (ANCIENT_TREE.y - 2) * S, 58, 36, `rgba(255, 214, 142, ${0.76 * lamp})`, `rgba(218, 154, 90, ${0.34 * lamp})`)
      addRadial(ctx, (ANCIENT_TREE.x - 6) * S, (ANCIENT_TREE.y - 46) * S, 64, 44, `rgba(255, 218, 148, ${0.62 * lamp})`, `rgba(210, 152, 96, ${0.24 * lamp})`)
      addRadial(ctx, HOME.x * S, (HOME.y - 6) * S, 58, 38, `rgba(255, 210, 136, ${0.86 * lamp})`, `rgba(224, 150, 86, ${0.41 * lamp})`)
      addRadial(ctx, HOME.x * S, (HOME.y - 62) * S, 36, 26, `rgba(255, 214, 142, ${0.46 * lamp})`, `rgba(212, 148, 88, ${0.2 * lamp})`)
      const [tr, tg, tb] = unpackRgb(state.towerColor)
      addRadial(ctx, TOWER.x * S, (TOWER.y - 84) * S, 36, 26, `rgba(${tr},${tg},${tb},${0.86 * lamp})`, `rgba(${tr},${tg},${tb},${0.36 * lamp})`)
      addRadial(ctx, (TOWER.x + 4) * S, (TOWER.y - 16) * S, 30, 20, `rgba(255, 210, 138, ${0.68 * lamp})`, `rgba(212, 148, 86, ${0.3 * lamp})`)
      // Phase 3D festive garlands, outdoor Christmas pine, pier pillars & cohesive shoreline lanterns
      for (const fl of getFestivalLightSpecs(this.season)) {
        const fa = fl.strength * lamp
        addRadial(ctx, fl.x * S, fl.y * S, fl.rx, fl.ry, `rgba(255, 212, 136, ${fa})`, `rgba(214, 146, 82, ${fa * 0.42})`)
      }
    }

    if (state.studyRoofLit) {
      const awX = (HOME.x + COTTAGE_META.atticWindow.dx) * S
      const awY = (HOME.y + COTTAGE_META.atticWindow.dy + 4) * S
      const sA = Math.max(0.45, 0.82 * lamp)
      addRadial(ctx, awX, awY, 40, 28, `rgba(255, 218, 146, ${sA})`, `rgba(222, 158, 92, ${sA * 0.44})`)
    }
    this.lightTex.refresh()
  }

  private paintStaticBloom(lamp: number, dusk: number, winterSun: number, state: IslandLightState): void {
    const ctx = this.bloomTex.getContext()
    ctx.clearRect(0, 0, LW, LH)
    ctx.globalCompositeOperation = 'lighter'

    if (winterSun > 0.02) {
      // 凛冬白昼低角度暖阳斜洒（左上暖金轻洗，让粉雪高光温润柔和）
      const wg = ctx.createLinearGradient(0, 0, LW * 0.9, LH * 0.85)
      wg.addColorStop(0, `rgba(255, 232, 186, ${0.14 * winterSun})`)
      wg.addColorStop(0.5, `rgba(255, 224, 174, ${0.055 * winterSun})`)
      wg.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = wg
      ctx.fillRect(0, 0, LW, LH)
    }

    if (dusk > 0.02) {
      const g = ctx.createLinearGradient(0, 0, LW, LH)
      g.addColorStop(0, `rgba(255, 194, 128, ${0.12 * dusk})`)
      g.addColorStop(0.55, `rgba(255, 168, 124, ${0.06 * dusk})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, LW, LH)
    }

    if (lamp > 0.01) {
      for (const [x, y] of LAMPS) {
        addRadial(ctx, (x + 0.5) * S, (y - 30) * S, 15, 13, `rgba(255, 212, 124, ${0.28 * lamp})`, `rgba(255, 166, 76, ${0.1 * lamp})`)
      }
      for (const [key, m] of Object.entries(NIGHT_MICRO_LAMPS)) {
        const ba = key === 'picnicCandle' ? 0.16 * lamp : 0.24 * lamp
        addRadial(ctx, m.lightX * S, m.lightY * S, 11, 9, `rgba(255, 210, 124, ${ba})`, `rgba(255, 164, 76, ${ba * 0.35})`)
      }
      for (const bx of [GARDEN_ARCH.x - 10, GARDEN_ARCH.x, GARDEN_ARCH.x + 10]) {
        addRadial(ctx, bx * S, (GARDEN_ARCH.y - 15) * S, 8, 7, `rgba(255, 218, 134, ${0.22 * lamp})`, `rgba(255, 168, 82, ${0.08 * lamp})`)
      }
      for (const [lx, ly] of ANCIENT_TREE_NIGHT_LIGHTS) {
        addRadial(ctx, lx * S, ly * S, 9, 8, `rgba(255, 222, 142, ${0.18 * lamp})`, `rgba(255, 174, 88, ${0.06 * lamp})`)
      }
      addRadial(ctx, ANCIENT_TREE.x * S, (ANCIENT_TREE.y - 30) * S, 34, 24, `rgba(255, 210, 132, ${0.14 * lamp})`, `rgba(255, 166, 86, ${0.05 * lamp})`)
      for (const win of COTTAGE_META.floorWindows) {
        addRadial(ctx, (HOME.x + win.dx) * S, (HOME.y + win.dy + 2) * S, 16, 12, `rgba(255, 206, 118, ${0.24 * lamp})`, `rgba(255, 156, 72, ${0.08 * lamp})`)
      }
      addRadial(ctx, (HOME.x + COTTAGE_META.porchLamp.dx) * S, (HOME.y + COTTAGE_META.porchLamp.dy) * S, 11, 10, `rgba(255, 218, 134, ${0.26 * lamp})`, `rgba(255, 168, 82, ${0.09 * lamp})`)
      const [tr, tg, tb] = unpackRgb(state.towerColor)
      addRadial(ctx, TOWER.x * S, (TOWER.y - 84) * S, 24, 18, `rgba(${tr},${tg},${tb},${0.42 * lamp})`, `rgba(${tr},${tg},${tb},${0.15 * lamp})`)
      addRadial(ctx, (TOWER.x + 9.5) * S, (TOWER.y - 22) * S, 10, 9, `rgba(255, 214, 128, ${0.26 * lamp})`, `rgba(255, 166, 82, ${0.09 * lamp})`)
      for (const fl of getFestivalLightSpecs(this.season)) {
        const fb = fl.strength * 0.34 * lamp
        addRadial(ctx, fl.x * S, fl.y * S, fl.bloomR, fl.bloomR * 0.85, `rgba(255, 214, 132, ${fb})`, `rgba(255, 164, 78, ${fb * 0.36})`)
      }
    }

    if (state.studyRoofLit) {
      const awX = (HOME.x + COTTAGE_META.atticWindow.dx) * S
      const awY = (HOME.y + COTTAGE_META.atticWindow.dy + 2) * S
      const sBloom = 0.16 + 0.22 * lamp
      addRadial(ctx, awX, awY, 26, 16, `rgba(255, 212, 122, ${sBloom})`, `rgba(255, 162, 74, ${sBloom * 0.36})`)
      const skX = (HOME.x + COTTAGE_META.skylight.dx) * S
      const skY = (HOME.y + COTTAGE_META.skylight.dy) * S
      addRadial(ctx, skX, skY, 9, 9, `rgba(255, 214, 128, ${sBloom * 0.85})`, `rgba(255, 166, 78, ${sBloom * 0.28})`)
    }
    this.bloomTex.refresh()
  }
}
