import Phaser from 'phaser'
import { COTTAGE_META } from './cottage'
import { HOME, LAMPS, TOWER, WORLD } from './island'

export interface IslandLightState {
  hour: number
  timeMs: number
  towerColor: number
  studyRoofLit: boolean
  reducedMotion: boolean
}

const LW = WORLD.width / 2 // 320 (0.5x smooth lightmap scaled 2x with LINEAR filtering)
const LH = WORLD.height / 2 // 240
const LIGHTMAP_KEY = 'island-lightmap-v1'
const BLOOM_KEY = 'island-bloom-v1'

const AMBIENT_STOPS: ReadonlyArray<{ h: number; rgb: readonly [number, number, number] }> = [
  { h: 0, rgb: [90, 102, 156] },     // deep cozy starry midnight indigo (#5a669c)
  { h: 5, rgb: [94, 106, 160] },
  { h: 6.4, rgb: [226, 188, 206] },  // soft rose-violet dawn mist
  { h: 7.8, rgb: [255, 248, 238] },
  { h: 8.5, rgb: [255, 255, 255] },  // pure crisp daytime
  { h: 16.0, rgb: [255, 255, 255] },
  { h: 17.6, rgb: [248, 206, 164] }, // warm honey golden hour
  { h: 18.8, rgb: [192, 152, 168] }, // sunset twilight rose
  { h: 19.8, rgb: [118, 124, 174] }, // early dusk blue
  { h: 20.6, rgb: [90, 102, 156] },  // full starry night
  { h: 24, rgb: [90, 102, 156] },
]

const FIREFLY_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [148, 266], [176, 286], [194, 256], [162, 304], // west flower garden
  [214, 154], [254, 138], [312, 146], [358, 166], // northern oak grove
  [364, 296], [392, 314], [418, 246], [234, 326], // picnic meadow & paths
]

interface Firefly {
  sprite: Phaser.GameObjects.Rectangle
  bx: number
  by: number
  phase: number
  rx: number
  ry: number
  speed: number
}

function ambientAtHour(hour: number): [number, number, number] {
  const h = ((hour % 24) + 24) % 24
  for (let i = 0; i < AMBIENT_STOPS.length - 1; i++) {
    const a = AMBIENT_STOPS[i], b = AMBIENT_STOPS[i + 1]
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

/** Smooth 0..1 lamp/lighthouse activation curve: lights gently kindle at dusk & fade at dawn. */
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
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  inner: string,
  mid: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx)
  g.addColorStop(0, inner)
  g.addColorStop(0.48, mid)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawVolumetricCone(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  angle: number,
  len: number,
  spread: number,
  r: number,
  g: number,
  b: number,
  peakAlpha: number,
): void {
  const ex = ox + Math.cos(angle) * len
  const ey = oy + Math.sin(angle) * len * 0.56
  // Layered concentric cones produce soft feathered beam edges with zero hard triangle lines
  const layers: ReadonlyArray<readonly [number, number]> = [
    [spread * 1.32, 0.24],
    [spread * 0.92, 0.36],
    [spread * 0.52, 0.44],
  ]
  for (const [sp, weight] of layers) {
    const a = peakAlpha * weight
    const x1 = ox + Math.cos(angle - sp) * len
    const y1 = oy + Math.sin(angle - sp) * len * 0.56
    const x2 = ox + Math.cos(angle + sp) * len
    const y2 = oy + Math.sin(angle + sp) * len * 0.56
    const grad = ctx.createLinearGradient(ox, oy, ex, ey)
    grad.addColorStop(0, `rgba(${r},${g},${b},${a})`)
    grad.addColorStop(0.35, `rgba(${r},${g},${b},${a * 0.62})`)
    grad.addColorStop(0.75, `rgba(${r},${g},${b},${a * 0.2})`)
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.closePath()
    ctx.fill()
  }
}

/**
 * Dual-pass WebGL 2D Lighting Engine for the Main Island (640x480):
 * - Pass 1 (MULTIPLY, depth 5000): 0.5x bilinear atmospheric lightmap with smooth warm pools under
 *   every streetlamp, cottage patio, lighthouse steps & real-time sweeping lighthouse beam illumination.
 * - Mid Layer (depth 5060): Pixel-exact crisp emissive panes (cottage windows, door panes, porch sconce,
 *   2F study window + skylight, streetlamp bulbs, lighthouse lantern + portholes).
 * - Pass 2 (ADD, depth 5120): Volumetric feathered lighthouse beam, warm bloom halos, dock water lamp
 *   shimmer, dawn/dusk horizon rim glow & drifting night fireflies.
 */
export class IslandLighting {
  private readonly lightTex: Phaser.Textures.CanvasTexture
  private readonly bloomTex: Phaser.Textures.CanvasTexture
  private readonly lightImg: Phaser.GameObjects.Image
  private readonly bloomImg: Phaser.GameObjects.Image
  private readonly nightEmissives: Phaser.GameObjects.Container
  private readonly studyEmissives: Phaser.GameObjects.Container
  private readonly towerGlass: Phaser.GameObjects.Rectangle
  private readonly fireflies: Firefly[] = []
  private lastPaintMs = -1000
  private lastStaticKey = ''

  constructor(private readonly scene: Phaser.Scene, initialTowerColor: number) {
    this.lightTex = this.ensureCanvas(LIGHTMAP_KEY)
    this.bloomTex = this.ensureCanvas(BLOOM_KEY)

    this.lightImg = scene.add.image(0, 0, LIGHTMAP_KEY)
      .setOrigin(0)
      .setScale(2)
      .setDepth(5000)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)

    // Crisp pixel-exact emissive layer (stays sharp above MULTIPLY shadow!)
    this.nightEmissives = scene.add.container(0, 0).setDepth(5060).setAlpha(0)
    for (const [x, y] of LAMPS) {
      this.nightEmissives.add(scene.add.rectangle(x + 0.5, y - 30.5, 5, 7, 0xffdf96))
      this.nightEmissives.add(scene.add.rectangle(x + 0.5, y - 30.5, 1, 7, 0x8a5a38))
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
    this.nightEmissives.add(scene.add.rectangle(awX, awY, aw.w, aw.h, 0xffd98a, 0.58))
    for (const mx of aw.mullionsX) this.nightEmissives.add(scene.add.rectangle(awX + mx, awY, 1, aw.h, 0x6e4529))
    this.nightEmissives.add(scene.add.rectangle(awX, HOME.y + aw.transomY, aw.w, 1, 0x6e4529))
    // Lighthouse lantern glass (colored dynamically), upper porthole, door porthole & brass sconce
    this.towerGlass = scene.add.rectangle(TOWER.x, TOWER.y - 84, 14, 15, initialTowerColor)
    this.nightEmissives.add(this.towerGlass)
    this.nightEmissives.add(scene.add.rectangle(TOWER.x, TOWER.y - 84, 2, 15, 0x454b57))
    this.nightEmissives.add(scene.add.rectangle(TOWER.x, TOWER.y - 50, 4, 6, 0xffd98a, 0.9))
    this.nightEmissives.add(scene.add.rectangle(TOWER.x, TOWER.y - 20, 2, 2, 0xffd98a, 0.85))
    this.nightEmissives.add(scene.add.rectangle(TOWER.x + 9.5, TOWER.y - 22, 1, 2, 0xfff3c4))

    // 2F Starlight Attic Study active emissives (visible day OR night whenever studying!)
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

    // Pass 2: Volumetric ADD bloom layer
    this.bloomImg = scene.add.image(0, 0, BLOOM_KEY)
      .setOrigin(0)
      .setScale(2)
      .setDepth(5120)
      .setBlendMode(Phaser.BlendModes.ADD)

    // Delicate golden sea-breeze fireflies (dusk & night only)
    FIREFLY_ANCHORS.forEach(([bx, by], i) => {
      const sprite = scene.add.rectangle(bx, by, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 === 0 ? 0xffe699 : 0xd8f29e, 0)
        .setDepth(5130)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.fireflies.push({
        sprite,
        bx,
        by,
        phase: i * 1.17,
        rx: 6 + (i % 4) * 3,
        ry: 4 + (i % 3) * 2,
        speed: 0.00055 + (i % 4) * 0.00014,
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

    // Animate golden fireflies over garden & groves at dusk/night
    const ffVis = !state.reducedMotion && lamp > 0.2
    for (const f of this.fireflies) {
      if (!ffVis) { f.sprite.setAlpha(0); continue }
      const t = state.timeMs * f.speed + f.phase
      f.sprite.setPosition(Math.round(f.bx + Math.sin(t) * f.rx), Math.round(f.by + Math.cos(t * 1.35) * f.ry))
      const pulse = Math.pow(Math.sin(t * 2.2) * 0.5 + 0.5, 2)
      f.sprite.setAlpha(pulse * 0.85 * Math.min(1, (lamp - 0.2) / 0.5))
    }

    if (!needsTint && !needsBloom) return
    const staticKey = `${ar}:${ag}:${ab}:${Math.round(lamp * 40)}:${state.towerColor}:${state.studyRoofLit ? 1 : 0}`
    // Throttle animated beam/water shimmer redraws to ~14 Hz (~70ms) for silky motion at <0.4ms cost
    const dynamic = !state.reducedMotion && lamp > 0.05
    if (!force && staticKey === this.lastStaticKey && (!dynamic || state.timeMs - this.lastPaintMs < 70)) return
    this.lastPaintMs = state.timeMs
    this.lastStaticKey = staticKey

    const beamAngle = state.reducedMotion ? 0.35 : Math.sin(state.timeMs * 0.00055) * 0.95 + 0.35
    const flicker = state.reducedMotion ? 0 : Math.sin(state.timeMs * 0.0042) * 0.03
    if (needsTint) this.paintLightmap(ar, ag, ab, lamp, state, beamAngle, flicker)
    if (needsBloom) this.paintBloom(lamp, dusk, state, beamAngle, flicker)
  }

  private paintLightmap(
    ar: number, ag: number, ab: number, lamp: number,
    state: IslandLightState, beamAngle: number, flicker: number,
  ): void {
    const ctx = this.lightTex.getContext()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgb(${ar},${ag},${ab})`
    ctx.fillRect(0, 0, LW, LH)

    if (lamp <= 0.01 && !state.studyRoofLit) { this.lightTex.refresh(); return }
    ctx.globalCompositeOperation = 'lighter'
    const S = 0.5 // world -> 0.5x lightmap coordinate scale

    if (lamp > 0.01) {
      // 1. Three island streetlamps: luminous ground pools along paths + lantern head glow
      const lA = (0.76 + flicker) * lamp
      for (const [x, y] of LAMPS) {
        addRadial(ctx, x * S, (y - 4) * S, 30, 19, `rgba(255, 212, 138, ${lA})`, `rgba(218, 152, 86, ${lA * 0.44})`)
        addRadial(ctx, x * S, (y - 30) * S, 18, 15, `rgba(255, 224, 152, ${lA * 0.85})`, `rgba(210, 150, 88, ${lA * 0.34})`)
      }
      // Subtle warm golden light onto dock pier planks beside dock streetlamp
      addRadial(ctx, 326 * S, 372 * S, 24, 16, `rgba(248, 198, 126, ${0.38 * lamp})`, `rgba(182, 132, 82, ${0.16 * lamp})`)

      // 2. Cottage front patio & cozy hearth spill (warmest focal beacon on the island)
      const hA = (0.82 + flicker * 0.8) * lamp
      addRadial(ctx, HOME.x * S, (HOME.y - 6) * S, 46, 30, `rgba(255, 210, 136, ${hA})`, `rgba(220, 148, 84, ${hA * 0.48})`)
      addRadial(ctx, (HOME.x - 32) * S, (HOME.y - 20) * S, 24, 18, `rgba(255, 214, 142, ${0.58 * lamp})`, `rgba(205, 144, 84, ${0.24 * lamp})`)
      addRadial(ctx, (HOME.x + 32) * S, (HOME.y - 20) * S, 24, 18, `rgba(255, 214, 142, ${0.58 * lamp})`, `rgba(205, 144, 84, ${0.24 * lamp})`)

      // 3. Lighthouse lantern room + real-time sweeping beam illumination + doorway steps sconce
      const [tr, tg, tb] = unpackRgb(state.towerColor)
      const bx = TOWER.x * S, by = (TOWER.y - 84) * S
      addRadial(ctx, bx, by, 34, 24, `rgba(${tr},${tg},${tb},${0.86 * lamp})`, `rgba(${tr},${tg},${tb},${0.36 * lamp})`)
      drawVolumetricCone(ctx, bx, by, beamAngle, 76, 0.25, tr, tg, tb, 0.62 * lamp)
      // Doorway sconce & stone steps warm pool
      addRadial(ctx, (TOWER.x + 4) * S, (TOWER.y - 16) * S, 24, 16, `rgba(255, 212, 142, ${0.64 * lamp})`, `rgba(210, 146, 86, ${0.28 * lamp})`)
      // Gentle moonlight relief over west flower garden & picnic meadow
      addRadial(ctx, 168 * S, 276 * S, 40, 28, `rgba(156, 184, 234, ${0.34 * lamp})`, `rgba(112, 140, 196, ${0.14 * lamp})`)
      addRadial(ctx, 376 * S, 308 * S, 30, 22, `rgba(152, 180, 230, ${0.26 * lamp})`, `rgba(108, 136, 190, ${0.1 * lamp})`)
    }

    // 4. 2F Starlight Attic Study extra glow on balcony & upper roof
    if (state.studyRoofLit) {
      const awX = (HOME.x + COTTAGE_META.atticWindow.dx) * S
      const awY = (HOME.y + COTTAGE_META.atticWindow.dy + 4) * S
      const sA = Math.max(0.45, 0.82 * lamp)
      addRadial(ctx, awX, awY, 34, 24, `rgba(255, 218, 146, ${sA})`, `rgba(222, 158, 92, ${sA * 0.42})`)
    }

    this.lightTex.refresh()
  }

  private paintBloom(
    lamp: number, dusk: number, state: IslandLightState, beamAngle: number, flicker: number,
  ): void {
    const ctx = this.bloomTex.getContext()
    ctx.clearRect(0, 0, LW, LH)
    ctx.globalCompositeOperation = 'lighter'
    const S = 0.5

    // Subtle warm golden-hour rim glow at dawn & dusk
    if (dusk > 0.02) {
      const g = ctx.createLinearGradient(0, 0, LW, LH)
      g.addColorStop(0, `rgba(255, 194, 128, ${0.11 * dusk})`)
      g.addColorStop(0.55, `rgba(255, 168, 124, ${0.05 * dusk})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, LW, LH)
    }

    if (lamp > 0.01) {
      // Streetlamp lantern halos + shimmering water reflection beside dock
      const haloA = (0.3 + flicker * 0.9) * lamp
      for (const [x, y] of LAMPS) {
        addRadial(ctx, (x + 0.5) * S, (y - 30) * S, 14, 12, `rgba(255, 212, 122, ${haloA})`, `rgba(255, 168, 76, ${haloA * 0.34})`)
      }
      const shimmerX = (340 + (state.reducedMotion ? 0 : Math.sin(state.timeMs * 0.0022) * 3)) * S
      addRadial(ctx, shimmerX, 404 * S, 18, 10, `rgba(255, 206, 118, ${0.16 * lamp})`, `rgba(255, 162, 78, ${0.06 * lamp})`)

      // Cottage warm window & porch glow halos
      const wA = 0.24 * lamp
      for (const win of COTTAGE_META.floorWindows) {
        addRadial(ctx, (HOME.x + win.dx) * S, (HOME.y + win.dy + 2) * S, 15, 11, `rgba(255, 206, 118, ${wA})`, `rgba(255, 156, 72, ${wA * 0.35})`)
      }
      addRadial(ctx, (HOME.x + COTTAGE_META.porchLamp.dx) * S, (HOME.y + COTTAGE_META.porchLamp.dy) * S, 10, 9, `rgba(255, 218, 134, ${0.26 * lamp})`, `rgba(255, 168, 82, ${0.09 * lamp})`)

      // Lighthouse volumetric feathered sweep beam + lantern room halo + water reflection
      const [tr, tg, tb] = unpackRgb(state.towerColor)
      const bx = TOWER.x * S, by = (TOWER.y - 84) * S
      drawVolumetricCone(ctx, bx, by, beamAngle, 82, 0.26, tr, tg, tb, 0.26 * lamp)
      drawVolumetricCone(ctx, bx, by, beamAngle, 52, 0.14, tr, tg, tb, 0.22 * lamp)
      addRadial(ctx, bx, by, 22, 16, `rgba(${tr},${tg},${tb},${0.38 * lamp})`, `rgba(${tr},${tg},${tb},${0.14 * lamp})`)
      // Soft sea reflection of the lighthouse color on the eastern cove
      const seaShift = state.reducedMotion ? 0 : Math.sin(state.timeMs * 0.0018) * 3
      addRadial(ctx, (556 + seaShift) * S, 314 * S, 24, 10, `rgba(${tr},${tg},${tb},${0.15 * lamp})`, `rgba(${tr},${tg},${tb},${0.05 * lamp})`)
      // Lighthouse doorway sconce halo
      addRadial(ctx, (TOWER.x + 9.5) * S, (TOWER.y - 22) * S, 9, 8, `rgba(255, 214, 128, ${0.26 * lamp})`, `rgba(255, 166, 82, ${0.09 * lamp})`)
    }

    // 2F Starlight Attic Study active warm balcony bloom (subtle in daytime, luminous at dusk/night)
    if (state.studyRoofLit) {
      const awX = (HOME.x + COTTAGE_META.atticWindow.dx) * S
      const awY = (HOME.y + COTTAGE_META.atticWindow.dy + 2) * S
      const sBloom = 0.16 + 0.22 * lamp
      addRadial(ctx, awX, awY, 24, 15, `rgba(255, 212, 122, ${sBloom})`, `rgba(255, 162, 74, ${sBloom * 0.36})`)
      const skX = (HOME.x + COTTAGE_META.skylight.dx) * S
      const skY = (HOME.y + COTTAGE_META.skylight.dy) * S
      addRadial(ctx, skX, skY, 9, 9, `rgba(255, 214, 128, ${sBloom * 0.85})`, `rgba(255, 166, 78, ${sBloom * 0.28})`)
    }

    this.bloomTex.refresh()
  }
}
