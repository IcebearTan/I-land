import Phaser from 'phaser'
import { COTTAGE_META } from './cottage'
import { HOME, LAMPS, landDistance, TOWER, WORLD } from './island'
import {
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

const LW = WORLD.width / 2 // 320 (0.5x smooth lightmap scaled 2x with LINEAR filtering)
const LH = WORLD.height / 2 // 240
const S = 0.5
const LIGHTMAP_KEY = 'island-lightmap-v2'
const BLOOM_KEY = 'island-bloom-v2'

/**
 * Harmonious, velvety island twilight palette:
 * Warm plum-indigo on land (never cold slate-gray!) fading into deeper starry sapphire sea around the rim.
 */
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

const FIREFLY_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [148, 266], [176, 286], [194, 256], [162, 304], // west flower garden
  [214, 154], [254, 138], [312, 146], [358, 166], // northern oak grove
  [364, 296], [392, 314], [418, 246], [234, 326], // picnic meadow & paths
]

interface Firefly {
  sprite: Phaser.GameObjects.Rectangle
  bx: number; by: number; phase: number; rx: number; ry: number; speed: number
}
interface LiveGlint {
  spec: SeaGlintSpec
  sprite: Phaser.GameObjects.Rectangle
}
interface LiveStar {
  spec: SeaStarSpec
  sprite: Phaser.GameObjects.Rectangle
}

function ambientAtHour(hour: number): [number, number, number] {
  const h = ((hour % 24) + 24) % 24
  for (let i = 0; i < LAND_AMBIENT_STOPS.length - 1; i++) {
    const a = LAND_AMBIENT_STOPS[i], b = LAND_AMBIENT_STOPS[i + 1]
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

/**
 * Physically-inspired lighthouse optical sweep (zero triangle edges!):
 * 1) 14 overlapping Gaussian radial mist puffs marching out from the lantern lens across the sea.
 * 2) Dedicated flat horizontal water-surface reflection pools wherever the beam sweeps over open water
 *    (landDistance > 0.98), lighting up dark ocean waves without overexposing pale beach sand.
 */
function paintLighthouseSweep(
  ctx: CanvasRenderingContext2D,
  angle: number,
  rgb: readonly [number, number, number],
  airPeak: number,
  seaPeak: number,
): void {
  const ox = TOWER.x, oy = TOWER.y - 84
  const [r, g, b] = rgb
  const cos = Math.cos(angle), sin = Math.sin(angle)

  // 1. Seamless Gaussian atmospheric light shaft (0 straight lines / 0 geometric cones!)
  for (let i = 1; i <= 14; i++) {
    const t = i / 14
    const dist = 14 + t * 310
    const wx = ox + cos * dist
    const wy = oy + sin * dist * 0.62
    const rad = (7 + dist * 0.16) * S
    const a = airPeak * Math.pow(1 - t * 0.82, 1.35) * 0.42
    addRadial(ctx, wx * S, wy * S, rad, rad * 0.72, `rgba(${r},${g},${b},${a})`, `rgba(${r},${g},${b},${a * 0.36})`)
  }

  // 2. Projected sea-surface & shoreline illumination ribbon along the sweeping ray
  const stops = [68, 104, 144, 188, 236, 286, 336]
  for (let i = 0; i < stops.length; i++) {
    const dist = stops[i]
    const wx = TOWER.x + cos * dist
    const wy = (TOWER.y - 40) + sin * dist * 0.68 + 16
    const ld = landDistance(wx, wy)
    const onSea = ld > 0.99
    const fade = 1 - i * 0.10
    // Keep pale sand gentle while brightly illuminating dark night ocean water!
    const peak = (onSea ? seaPeak : seaPeak * 0.34) * fade
    const rx = (28 + i * 9) * (onSea ? 1.25 : 0.8)
    const ry = (11 + i * 3.5) * (onSea ? 0.82 : 0.65)
    addRadial(ctx, wx * S, wy * S, rx, ry, `rgba(${r},${g},${b},${peak})`, `rgba(${r},${g},${b},${peak * 0.44})`)
  }
}

export class IslandLighting {
  private readonly lightTex: Phaser.Textures.CanvasTexture
  private readonly bloomTex: Phaser.Textures.CanvasTexture
  private readonly lightImg: Phaser.GameObjects.Image
  private readonly bloomImg: Phaser.GameObjects.Image
  private readonly nightEmissives: Phaser.GameObjects.Container
  private readonly studyEmissives: Phaser.GameObjects.Container
  private readonly towerGlass: Phaser.GameObjects.Rectangle
  private readonly fireflies: Firefly[] = []
  private readonly seaGlints: LiveGlint[] = []
  private readonly seaStars: LiveStar[] = []
  private lastPaintMs = -1000
  private lastStaticKey = ''

  constructor(private readonly scene: Phaser.Scene, initialTowerColor: number) {
    placeIslandNightProps(scene)
    this.lightTex = this.ensureCanvas(LIGHTMAP_KEY)
    this.bloomTex = this.ensureCanvas(BLOOM_KEY)

    this.lightImg = scene.add.image(0, 0, LIGHTMAP_KEY)
      .setOrigin(0).setScale(2).setDepth(5000).setBlendMode(Phaser.BlendModes.MULTIPLY)

    // Crisp pixel-exact emissive layer above MULTIPLY shadow
    this.nightEmissives = scene.add.container(0, 0).setDepth(5060).setAlpha(0)
    for (const [x, y] of LAMPS) {
      this.nightEmissives.add(scene.add.rectangle(x + 0.5, y - 30.5, 5, 7, 0xffdf96))
      this.nightEmissives.add(scene.add.rectangle(x + 0.5, y - 30.5, 1, 7, 0x8a5a38))
    }
    // Micro-lantern glowing warm cores (dock, picnic candle, 2 garden globes, bench lantern)
    for (const m of Object.values(NIGHT_MICRO_LAMPS)) {
      this.nightEmissives.add(scene.add.rectangle(m.lightX, m.lightY, 3, 3, 0xffe49e))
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
    // Lighthouse lantern glass + upper porthole + door porthole + sconce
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

    // Live ocean wave specular glints that light up dynamically ONLY where the lighthouse beam touches water!
    for (const spec of buildSeaBeamGlints()) {
      const sprite = scene.add.rectangle(spec.x, spec.y, spec.w, 1, initialTowerColor, 0)
        .setDepth(5070).setBlendMode(Phaser.BlendModes.ADD)
      this.seaGlints.push({ spec, sprite })
    }

    // Subtle twinkling starlight reflections on the deep outer ocean
    for (const spec of buildSeaStarReflections()) {
      const sprite = scene.add.rectangle(spec.x, spec.y, spec.big ? 2 : 1, 1, 0xdfe9ff, 0)
        .setDepth(5068).setBlendMode(Phaser.BlendModes.ADD)
      this.seaStars.push({ spec, sprite })
    }

    // Pass 2: Volumetric ADD bloom layer
    this.bloomImg = scene.add.image(0, 0, BLOOM_KEY)
      .setOrigin(0).setScale(2).setDepth(5120).setBlendMode(Phaser.BlendModes.ADD)

    // Delicate golden sea-breeze fireflies (dusk & night only)
    FIREFLY_ANCHORS.forEach(([bx, by], i) => {
      const sprite = scene.add.rectangle(bx, by, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 === 0 ? 0xffe699 : 0xd8f29e, 0)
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
    for (const g of this.seaGlints) g.sprite.setFillStyle(hex)
    this.lastStaticKey = ''
  }

  update(state: IslandLightState, force = false): void {
    const lamp = islandLampStrength(state.hour)
    const dusk = duskGlowWeight(state.hour)
    const [ar, ag, ab] = ambientAtHour(state.hour)
    const needsTint = ar < 254 || ag < 254 || ab < 254
    const needsBloom = lamp > 0.02 || dusk > 0.02 || state.studyRoofLit

    this.lightImg.setVisible(needsTint)
    this.bloomImg.setVisible(needsBloom)
    this.nightEmissives.setAlpha(lamp)
    this.studyEmissives.setVisible(state.studyRoofLit)

    const beamAngle = state.reducedMotion ? 0.55 : Math.sin(state.timeMs * 0.00052) * 0.92 + 0.42

    // Update golden fireflies & deep-sea starlight reflections
    const nightAnim = lamp > 0.15
    for (const f of this.fireflies) {
      if (!nightAnim || state.reducedMotion) { f.sprite.setAlpha(0); continue }
      const t = state.timeMs * f.speed + f.phase
      f.sprite.setPosition(Math.round(f.bx + Math.sin(t) * f.rx), Math.round(f.by + Math.cos(t * 1.35) * f.ry))
      f.sprite.setAlpha(Math.pow(Math.sin(t * 2.2) * 0.5 + 0.5, 2) * 0.82 * Math.min(1, (lamp - 0.15) / 0.5))
    }
    for (const st of this.seaStars) {
      if (lamp <= 0.25) { st.sprite.setAlpha(0); continue }
      const tw = state.reducedMotion ? 0.55 : 0.28 + Math.pow(Math.sin(state.timeMs * 0.0014 + st.spec.phase) * 0.5 + 0.5, 2) * 0.55
      st.sprite.setAlpha(tw * Math.min(1, (lamp - 0.25) / 0.5))
    }

    // Dynamically ignite ocean wave sparkles strictly where the sweeping lighthouse beam hits the water!
    const ox = TOWER.x, oy = TOWER.y - 30
    for (const g of this.seaGlints) {
      if (lamp <= 0.05) { g.sprite.setAlpha(0); continue }
      const dx = g.spec.x - ox
      const dy = (g.spec.y - oy) / 0.68
      const dist = Math.hypot(dx, dy)
      if (dist < 42 || dist > 335) { g.sprite.setAlpha(0); continue }
      let da = Math.atan2(dy, dx) - beamAngle
      while (da > Math.PI) da -= Math.PI * 2
      while (da < -Math.PI) da += Math.PI * 2
      const cone = 0.28
      if (Math.abs(da) >= cone) { g.sprite.setAlpha(0); continue }
      const angFactor = Math.pow(1 - Math.abs(da) / cone, 1.45)
      const distFactor = Math.sin(Math.min(1, (dist - 42) / 293) * Math.PI * 0.85 + 0.15)
      const wavePulse = state.reducedMotion ? 0.85 : 0.55 + Math.sin(state.timeMs * 0.0055 + g.spec.phase) * 0.45
      if (!state.reducedMotion) g.sprite.setX(Math.round(g.spec.x + Math.sin(state.timeMs * 0.002 + g.spec.phase) * 2))
      g.sprite.setAlpha(Math.min(1, angFactor * distFactor * wavePulse * 0.95 * lamp))
    }

    if (!needsTint && !needsBloom) return
    const staticKey = `${ar}:${ag}:${ab}:${Math.round(lamp * 40)}:${state.towerColor}:${state.studyRoofLit ? 1 : 0}`
    const dynamic = !state.reducedMotion && lamp > 0.05
    if (!force && staticKey === this.lastStaticKey && (!dynamic || state.timeMs - this.lastPaintMs < 70)) return
    this.lastPaintMs = state.timeMs
    this.lastStaticKey = staticKey

    const flicker = state.reducedMotion ? 0 : Math.sin(state.timeMs * 0.0042) * 0.028
    if (needsTint) this.paintLightmap(ar, ag, ab, lamp, state, beamAngle, flicker)
    if (needsBloom) this.paintBloom(lamp, dusk, state, beamAngle, flicker)
  }

  private paintLightmap(
    ar: number, ag: number, ab: number, lamp: number,
    state: IslandLightState, beamAngle: number, flicker: number,
  ): void {
    const ctx = this.lightTex.getContext()
    ctx.globalCompositeOperation = 'source-over'
    // Velvety radial twilight grading: warmer lavender-indigo on the island, deeper starry sapphire over outer ocean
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
      // Soft warm unifying island hearth aura bridging cottage, paths, garden & picnic meadow
      addRadial(ctx, 295 * S, 248 * S, 138, 92, `rgba(210, 152, 108, ${0.24 * lamp})`, `rgba(176, 126, 98, ${0.1 * lamp})`)

      // 1. Three main streetlamps: generous overlapping warm honey pools along paths
      const lA = (0.76 + flicker) * lamp
      for (const [x, y] of LAMPS) {
        addRadial(ctx, x * S, (y - 4) * S, 42, 28, `rgba(255, 208, 134, ${lA})`, `rgba(222, 150, 86, ${lA * 0.46})`)
        addRadial(ctx, x * S, (y - 30) * S, 22, 18, `rgba(255, 224, 152, ${lA * 0.82})`, `rgba(214, 150, 88, ${lA * 0.34})`)
      }

      // 2. Harmonious micro-lantern necklace (dock pier, picnic blanket, garden flowers, scenic bench)
      const mA = (0.64 + flicker * 0.7) * lamp
      addRadial(ctx, NIGHT_MICRO_LAMPS.dockPost.lightX * S, NIGHT_MICRO_LAMPS.dockPost.lightY * S, 34, 24, `rgba(255, 206, 132, ${mA})`, `rgba(212, 144, 84, ${mA * 0.42})`)
      addRadial(ctx, 320 * S, 396 * S, 28, 26, `rgba(255, 204, 130, ${0.42 * lamp})`, `rgba(196, 138, 84, ${0.18 * lamp})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.picnicCandle.lightX * S, NIGHT_MICRO_LAMPS.picnicCandle.lightY * S, 30, 22, `rgba(255, 204, 134, ${mA * 0.72})`, `rgba(214, 148, 88, ${mA * 0.34})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.gardenNorth.lightX * S, NIGHT_MICRO_LAMPS.gardenNorth.lightY * S, 36, 26, `rgba(255, 212, 142, ${mA * 0.85})`, `rgba(210, 148, 92, ${mA * 0.38})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.gardenSouth.lightX * S, NIGHT_MICRO_LAMPS.gardenSouth.lightY * S, 38, 28, `rgba(255, 212, 142, ${mA * 0.88})`, `rgba(210, 148, 92, ${mA * 0.38})`)
      addRadial(ctx, NIGHT_MICRO_LAMPS.benchLantern.lightX * S, NIGHT_MICRO_LAMPS.benchLantern.lightY * S, 36, 25, `rgba(255, 210, 138, ${mA * 0.9})`, `rgba(214, 148, 88, ${mA * 0.4})`)

      // 3. Cottage warm sanctuary glow spilling generously across stone patio & lawn
      const hA = (0.86 + flicker * 0.8) * lamp
      addRadial(ctx, HOME.x * S, (HOME.y - 6) * S, 58, 38, `rgba(255, 210, 136, ${hA})`, `rgba(224, 150, 86, ${hA * 0.48})`)
      addRadial(ctx, HOME.x * S, (HOME.y - 62) * S, 36, 26, `rgba(255, 214, 142, ${0.46 * lamp})`, `rgba(212, 148, 88, ${0.2 * lamp})`)

      // 4. Lighthouse lantern, doorway steps & REAL sea-illuminating sweep!
      const towerRgb = unpackRgb(state.towerColor)
      addRadial(ctx, TOWER.x * S, (TOWER.y - 84) * S, 36, 26, `rgba(${towerRgb[0]},${towerRgb[1]},${towerRgb[2]},${0.86 * lamp})`, `rgba(${towerRgb[0]},${towerRgb[1]},${towerRgb[2]},${0.36 * lamp})`)
      paintLighthouseSweep(ctx, beamAngle, towerRgb, 0.56 * lamp, 0.82 * lamp)
      addRadial(ctx, (TOWER.x + 4) * S, (TOWER.y - 16) * S, 30, 20, `rgba(255, 210, 138, ${0.68 * lamp})`, `rgba(212, 148, 86, ${0.3 * lamp})`)
    }

    // 5. 2F Starlight Attic Study extra warm glow on balcony & upper roof
    if (state.studyRoofLit) {
      const awX = (HOME.x + COTTAGE_META.atticWindow.dx) * S
      const awY = (HOME.y + COTTAGE_META.atticWindow.dy + 4) * S
      const sA = Math.max(0.45, 0.82 * lamp)
      addRadial(ctx, awX, awY, 40, 28, `rgba(255, 218, 146, ${sA})`, `rgba(222, 158, 92, ${sA * 0.44})`)
    }

    this.lightTex.refresh()
  }

  private paintBloom(
    lamp: number, dusk: number, state: IslandLightState, beamAngle: number, flicker: number,
  ): void {
    const ctx = this.bloomTex.getContext()
    ctx.clearRect(0, 0, LW, LH)
    ctx.globalCompositeOperation = 'lighter'

    if (dusk > 0.02) {
      const g = ctx.createLinearGradient(0, 0, LW, LH)
      g.addColorStop(0, `rgba(255, 194, 128, ${0.12 * dusk})`)
      g.addColorStop(0.55, `rgba(255, 168, 124, ${0.06 * dusk})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, LW, LH)
    }

    if (lamp > 0.01) {
      // Streetlamp halos & warm vertical shimmering reflection in the harbor water around the dock
      const haloA = (0.28 + flicker * 0.9) * lamp
      for (const [x, y] of LAMPS) {
        addRadial(ctx, (x + 0.5) * S, (y - 30) * S, 15, 13, `rgba(255, 212, 124, ${haloA})`, `rgba(255, 166, 76, ${haloA * 0.34})`)
      }
      for (const [key, m] of Object.entries(NIGHT_MICRO_LAMPS)) {
        const ba = key === 'picnicCandle' ? 0.16 * lamp : 0.24 * lamp
        addRadial(ctx, m.lightX * S, m.lightY * S, 11, 9, `rgba(255, 210, 124, ${ba})`, `rgba(255, 164, 76, ${ba * 0.35})`)
      }
      const shimmer = state.reducedMotion ? 0 : Math.sin(state.timeMs * 0.0022) * 3
      addRadial(ctx, (336 + shimmer) * S, 444 * S, 14, 16, `rgba(255, 206, 122, ${0.22 * lamp})`, `rgba(255, 162, 78, ${0.08 * lamp})`)
      addRadial(ctx, (342 - shimmer * 0.7) * S, 404 * S, 16, 10, `rgba(255, 206, 118, ${0.14 * lamp})`, `rgba(255, 162, 78, ${0.05 * lamp})`)

      // Cottage warm window & porch glow halos
      const wA = 0.24 * lamp
      for (const win of COTTAGE_META.floorWindows) {
        addRadial(ctx, (HOME.x + win.dx) * S, (HOME.y + win.dy + 2) * S, 16, 12, `rgba(255, 206, 118, ${wA})`, `rgba(255, 156, 72, ${wA * 0.35})`)
      }
      addRadial(ctx, (HOME.x + COTTAGE_META.porchLamp.dx) * S, (HOME.y + COTTAGE_META.porchLamp.dy) * S, 11, 10, `rgba(255, 218, 134, ${0.26 * lamp})`, `rgba(255, 168, 82, ${0.09 * lamp})`)

      // Lighthouse feathered volumetric air shaft + real sea-surface bloom sheen!
      const towerRgb = unpackRgb(state.towerColor)
      paintLighthouseSweep(ctx, beamAngle, towerRgb, 0.24 * lamp, 0.28 * lamp)
      addRadial(ctx, TOWER.x * S, (TOWER.y - 84) * S, 24, 18, `rgba(${towerRgb[0]},${towerRgb[1]},${towerRgb[2]},${0.42 * lamp})`, `rgba(${towerRgb[0]},${towerRgb[1]},${towerRgb[2]},${0.15 * lamp})`)
      addRadial(ctx, (TOWER.x + 9.5) * S, (TOWER.y - 22) * S, 10, 9, `rgba(255, 214, 128, ${0.26 * lamp})`, `rgba(255, 166, 82, ${0.09 * lamp})`)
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
