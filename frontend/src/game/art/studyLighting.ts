import Phaser from 'phaser'
import { STUDY_H, STUDY_LAYOUT, STUDY_W } from './studyLayout'

export interface StudyLightState {
  hour: number
  night: number
  elapsed: number
  lighthouseHex: string
  lampModes: readonly ['off' | 'soft' | 'focus', 'off' | 'soft' | 'focus']
  reducedMotion: boolean
}

const LIGHTMAP_KEY = 'study-lightmap-v2'
const BLOOM_KEY = 'study-bloom-v2'
const LAMP_PULSE_KEY = 'study-lamp-pulse-v2'
const BEACON_GLOW_KEY = 'study-beacon-glow-v2'

interface DustMote {
  sprite: Phaser.GameObjects.Rectangle
  baseX: number
  baseY: number
  phase: number
  speed: number
  driftX: number
  driftY: number
}

function addRadial(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  inner: string,
  mid: string,
): void {
  const g = ctx.createRadialGradient(x, y, 1, x, y, radius)
  g.addColorStop(0, inner)
  g.addColorStop(0.45, mid)
  g.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

function parseHexRGB(hex: string): [number, number, number] {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return [255, 217, 138]
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

/**
 * Dual-pass pure-GPU WebGL lighting renderer for the Starlight Attic Study:
 * - Pass 1 (MULTIPLY): warm-indigo twilight shadow with golden pools from banker's lamps,
 *   brass wall sconce, overhead fairy bulbs & cool moonlight through the 3-bay sea window.
 * - Pass 2 (ADD): soft lamp cones, diagonal window light shafts, live lighthouse beacon glow
 *   & delicate floating air dust motes (0 Canvas2D uploads/sec when idle).
 */
export class StudyLighting {
  private readonly lightTex: Phaser.Textures.CanvasTexture
  private readonly bloomTex: Phaser.Textures.CanvasTexture
  private readonly lightImg: Phaser.GameObjects.Image
  private readonly bloomImg: Phaser.GameObjects.Image
  private readonly lampPulses: [Phaser.GameObjects.Image, Phaser.GameObjects.Image]
  private readonly beaconGlow: Phaser.GameObjects.Image
  private readonly motes: DustMote[] = []
  private lastKey = ''

  constructor(private readonly scene: Phaser.Scene) {
    if (!scene.textures.exists(LAMP_PULSE_KEY)) {
      const tex = scene.textures.createCanvas(LAMP_PULSE_KEY, 96, 76)!
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
      addRadial(tex.getContext(), 48, 38, 42, 'rgba(255, 218, 134, 0.56)', 'rgba(255, 174, 82, 0.2)')
      tex.refresh()
    }
    if (!scene.textures.exists(BEACON_GLOW_KEY)) {
      const tex = scene.textures.createCanvas(BEACON_GLOW_KEY, 40, 40)!
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
      addRadial(tex.getContext(), 20, 20, 18, 'rgba(255, 255, 255, 0.85)', 'rgba(255, 255, 255, 0.25)')
      tex.refresh()
    }

    this.lightTex = this.ensureCanvas(LIGHTMAP_KEY)
    this.bloomTex = this.ensureCanvas(BLOOM_KEY)

    this.lightImg = scene.add.image(0, 0, LIGHTMAP_KEY)
      .setOrigin(0)
      .setDepth(24)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)

    this.bloomImg = scene.add.image(0, 0, BLOOM_KEY)
      .setOrigin(0)
      .setDepth(26)
      .setBlendMode(Phaser.BlendModes.ADD)

    const { lamps, desk, window: win } = STUDY_LAYOUT
    const pulse0 = scene.add.image(lamps[0] + 12, desk.y + 4, LAMP_PULSE_KEY)
      .setOrigin(0.5)
      .setDepth(27)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
    const pulse1 = scene.add.image(lamps[1] - 12, desk.y + 4, LAMP_PULSE_KEY)
      .setOrigin(0.5)
      .setDepth(27)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
    this.lampPulses = [pulse0, pulse1]

    // Live lighthouse glow in the distant right pane of the 3-bay window
    const beaconX = win.x + win.w - 23
    const beaconY = win.y + 33
    this.beaconGlow = scene.add.image(beaconX, beaconY, BEACON_GLOW_KEY)
      .setOrigin(0.5)
      .setDepth(27)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    // 7 delicate floating golden dust motes drifting softly across window & desk light
    const seeds: ReadonlyArray<readonly [number, number]> = [
      [112, 108], [136, 126], [160, 102], [184, 124], [206, 110], [122, 152], [198, 150],
    ]
    seeds.forEach(([bx, by], i) => {
      const sprite = scene.add.rectangle(bx, by, 1, 1, i % 2 === 0 ? 0xffe8b0 : 0xfff8df, 0)
        .setDepth(28)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.motes.push({
        sprite,
        baseX: bx,
        baseY: by,
        phase: i / seeds.length,
        speed: 0.00011 + (i % 3) * 0.00003,
        driftX: (i % 2 === 0 ? 1 : -1) * (4 + (i % 3) * 2),
        driftY: 5 + (i % 2) * 3,
      })
    })
  }

  private ensureCanvas(key: string): Phaser.Textures.CanvasTexture {
    if (this.scene.textures.exists(key)) return this.scene.textures.get(key) as Phaser.Textures.CanvasTexture
    return this.scene.textures.createCanvas(key, STUDY_W, STUDY_H)!
  }

  update(state: StudyLightState, force = false): void {
    const n = Phaser.Math.Clamp(state.night, 0, 1)
    const anyLamp = state.lampModes[0] !== 'off' || state.lampModes[1] !== 'off'
    const duskWarm = this.duskWarmth(state.hour)
    const activeLight = n > 0.02 || duskWarm > 0.02

    this.lightImg.setVisible(activeLight)
    this.bloomImg.setVisible(activeLight || anyLamp || n < 0.25)

    // Pure-GPU breathing lamp halos
    const breath = state.reducedMotion ? 0 : Math.sin(state.elapsed * 0.0022) * 0.05
    state.lampModes.forEach((mode, idx) => {
      const img = this.lampPulses[idx]
      if (mode === 'off') {
        img.setAlpha(0)
        return
      }
      const baseAlpha = mode === 'focus' ? 0.18 + n * 0.2 : 0.08 + n * 0.14
      img.setScale(mode === 'focus' ? 1.08 + breath : 0.86 + breath * 0.5)
      img.setAlpha(Math.max(0, baseAlpha + breath * 0.4))
    })

    // Distant lighthouse gentle pulse at dusk/night
    const [br, bg, bb] = parseHexRGB(state.lighthouseHex)
    const beaconTint = (br << 16) | (bg << 8) | bb
    if (n > 0.12) {
      const pulse = state.reducedMotion ? 0.85 : 0.72 + Math.sin(state.elapsed * 0.0026) * 0.28
      this.beaconGlow.setTint(beaconTint).setScale(0.7 + pulse * 0.25).setAlpha(n * 0.48 * pulse)
    } else {
      this.beaconGlow.setAlpha(0)
    }

    // Floating air motes catching sunbeams or night lamp light
    const moteAlpha = state.reducedMotion ? 0 : (anyLamp || n > 0.2 ? 0.45 : 0.32)
    for (const m of this.motes) {
      if (moteAlpha <= 0) { m.sprite.setAlpha(0); continue }
      const t = ((state.elapsed * m.speed + m.phase) % 1 + 1) % 1
      const x = m.baseX + Math.sin(t * Math.PI * 2 + m.phase * 6) * m.driftX
      const y = m.baseY - t * m.driftY
      m.sprite.setPosition(Math.round(x), Math.round(y))
      m.sprite.setAlpha(Math.sin(t * Math.PI) * moteAlpha)
    }

    // Re-bake static lightmap + bloom ONLY when quantized hour/night/lamps/beacon change
    const key = [
      Math.round(n * 32),
      Math.round(duskWarm * 16),
      state.lampModes[0],
      state.lampModes[1],
      state.lighthouseHex,
    ].join(':')
    if (!force && key === this.lastKey) return
    this.lastKey = key

    this.paintLightmap(n, duskWarm, state.lampModes)
    this.paintBloom(n, duskWarm, state.lampModes)
  }

  private duskWarmth(hour: number): number {
    const h = ((hour % 24) + 24) % 24
    if (h >= 16.2 && h < 19.8) return Math.sin(((h - 16.2) / 3.6) * Math.PI)
    if (h >= 5.4 && h < 8.2) return Math.sin(((h - 5.4) / 2.8) * Math.PI) * 0.7
    return 0
  }

  private paintLightmap(
    n: number,
    duskWarm: number,
    lampModes: readonly ['off' | 'soft' | 'focus', 'off' | 'soft' | 'focus'],
  ): void {
    const ctx = this.lightTex.getContext()
    // Warm-indigo twilight base at night (#655885) & gentle golden amber at dawn/dusk
    let ar = Math.round(255 - (255 - 101) * n)
    let ag = Math.round(255 - (255 - 88) * n - 14 * duskWarm * (1 - n * 0.5))
    let ab = Math.round(255 - (255 - 133) * n - 32 * duskWarm * (1 - n * 0.5))
    ar = Phaser.Math.Clamp(ar, 0, 255)
    ag = Phaser.Math.Clamp(ag, 0, 255)
    ab = Phaser.Math.Clamp(ab, 0, 255)

    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgb(${ar},${ag},${ab})`
    ctx.fillRect(0, 0, STUDY_W, STUDY_H)

    if (n <= 0.02) { this.lightTex.refresh(); return }

    ctx.globalCompositeOperation = 'lighter'
    const { lamps, desk, sconce, fairyBulbs, window: win } = STUDY_LAYOUT

    // 1. Left & right emerald-shade brass banker's lamps illuminating desk, books & seated couple
    lampModes.forEach((mode, idx) => {
      if (mode === 'off') return
      const lx = lamps[idx] + (idx === 0 ? 14 : -14)
      const ly = desk.y + 6
      const rad = mode === 'focus' ? 106 : 82
      const alpha = (mode === 'focus' ? 0.84 : 0.62) * n
      addRadial(ctx, lx, ly, rad, `rgba(255, 206, 134, ${alpha})`, `rgba(218, 152, 86, ${alpha * 0.48})`)
    })

    // 2. Right-wall vintage brass sconce warm pool
    const sconceA = 0.58 * n
    addRadial(ctx, sconce.cx, sconce.cy, 84, `rgba(255, 202, 128, ${sconceA})`, `rgba(212, 146, 84, ${sconceA * 0.45})`)

    // 3. Soft ambient bounce across the left oak bookshelf & globe
    addRadial(ctx, 48, 128, 76, `rgba(238, 190, 132, ${0.4 * n})`, `rgba(180, 136, 94, ${0.19 * n})`)

    // 4. Overhead fairy string bulbs washing the pitched oak rafters in warm gold
    const fairyA = 0.28 * n
    for (const [bx, by] of fairyBulbs) {
      addRadial(ctx, bx, by + 6, 44, `rgba(255, 214, 144, ${fairyA})`, `rgba(208, 152, 94, ${fairyA * 0.36})`)
    }

    // 5. Silvery-blue moonlight spilling gently from the panoramic sea window onto sill & desk
    addRadial(
      ctx,
      win.x + win.w / 2,
      win.y + win.h * 0.72,
      96,
      `rgba(142, 180, 236, ${0.38 * n})`,
      `rgba(94, 134, 198, ${0.18 * n})`,
    )

    // Keep the panoramic window glass pane crisp & un-darkened by interior shadows
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#edf3ff'
    ctx.fillRect(win.x, win.y, win.w, win.h)

    this.lightTex.refresh()
  }

  private paintBloom(
    n: number,
    duskWarm: number,
    lampModes: readonly ['off' | 'soft' | 'focus', 'off' | 'soft' | 'focus'],
  ): void {
    const ctx = this.bloomTex.getContext()
    ctx.clearRect(0, 0, STUDY_W, STUDY_H)
    ctx.globalCompositeOperation = 'lighter'

    const { lamps, desk, sconce, fairyBulbs, window: win } = STUDY_LAYOUT

    // Diagonal window light shaft (warm sunlit haze by day/dusk, silvery-blue moonbeam at night)
    ctx.save()
    const shaft = ctx.createLinearGradient(win.x + 64, win.y + 10, win.x + 36, desk.y + 42)
    if (n > 0.35) {
      shaft.addColorStop(0, `rgba(154, 196, 255, ${0.13 * n})`)
      shaft.addColorStop(0.6, `rgba(128, 174, 240, ${0.06 * n})`)
      shaft.addColorStop(1, 'rgba(128, 174, 240, 0)')
    } else {
      const a = 0.09 + duskWarm * 0.08
      shaft.addColorStop(0, `rgba(255, 232, 182, ${a})`)
      shaft.addColorStop(0.6, `rgba(255, 214, 152, ${a * 0.45})`)
      shaft.addColorStop(1, 'rgba(255, 214, 152, 0)')
    }
    ctx.fillStyle = shaft
    ctx.beginPath()
    ctx.moveTo(win.x + 12, win.y + 8)
    ctx.lineTo(win.x + win.w - 12, win.y + 8)
    ctx.lineTo(win.x + win.w - 30, desk.y + 44)
    ctx.lineTo(win.x - 16, desk.y + 44)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Soft downward cones & halos under each lit banker's lamp
    lampModes.forEach((mode, idx) => {
      if (mode === 'off') return
      const lx = lamps[idx]
      const coneA = (mode === 'focus' ? 0.2 : 0.1) * (0.45 + n * 0.55)
      addRadial(ctx, lx + (idx === 0 ? 8 : -8), desk.y + 3, mode === 'focus' ? 42 : 28,
        `rgba(255, 218, 134, ${coneA})`, `rgba(255, 172, 78, ${coneA * 0.38})`)
    })

    if (n > 0.06) {
      // Brass wall sconce golden halo
      addRadial(ctx, sconce.cx, sconce.cy - 2, 24, `rgba(255, 206, 118, ${0.22 * n})`, `rgba(255, 162, 76, ${0.08 * n})`)
      // Overhead fairy bulb pinprick halos
      for (const [bx, by] of fairyBulbs) {
        addRadial(ctx, bx, by + 1, 10, `rgba(255, 222, 138, ${0.24 * n})`, `rgba(255, 180, 94, ${0.08 * n})`)
      }
    }

    this.bloomTex.refresh()
  }
}
