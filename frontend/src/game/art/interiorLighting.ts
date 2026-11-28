import Phaser from 'phaser'
import { PixelArt } from './island'

export interface InteriorLightState {
  night: number
  elapsed: number
  boosted: boolean
  tvOn: boolean
  tvChannel: number
  reducedMotion: boolean
}

const W = 320
const H = 240
const LIGHTMAP_KEY = 'home-lightmap-v1'
const BLOOM_KEY = 'home-bloom-v1'
const FIRE_PULSE_KEY = 'home-fire-pulse-v1'
const SCONCE_KEY = 'home-sconce-v1'
const CANDLE_KEY = 'home-candle-v1'
const FAIRY_KEY = 'home-fairy-v1'

const FAIRY_BULBS: ReadonlyArray<readonly [number, number]> = [
  [36, 17], [78, 19], [118, 17], [160, 19], [202, 17], [244, 19], [284, 17],
]

const TV_LIGHT_RGB: ReadonlyArray<readonly [number, number, number]> = [
  [125, 205, 245], // Channel 0: sunny island sky
  [165, 185, 248], // Channel 1: moonlit ocean
  [255, 206, 152], // Channel 2: cozy sleeping cat
]

interface Ember {
  sprite: Phaser.GameObjects.Rectangle
  baseX: number
  baseY: number
  phase: number
  speed: number
  drift: number
}

function buildWarmFixtures(scene: Phaser.Scene): void {
  // Compact brass wall sconce (9x14)
  if (!scene.textures.exists(SCONCE_KEY)) {
    const p = new PixelArt(9, 14)
    p.rect(3, 8, 3, 5, '#523221')
    p.rect(4, 9, 1, 3, '#c28b58')
    p.rect(2, 2, 5, 7, '#6e4529')
    p.rect(3, 3, 3, 5, '#ffd98a')
    p.rect(4, 4, 1, 3, '#fff9e6')
    p.rect(1, 1, 7, 2, '#523221')
    p.rect(2, 1, 5, 1, '#dfb47c')
    p.texture(scene, SCONCE_KEY)
  }
  // Tiny beeswax candle & brass holder for the sofa side table (7x10)
  if (!scene.textures.exists(CANDLE_KEY)) {
    const p = new PixelArt(7, 10)
    p.rect(1, 8, 5, 2, '#8a5a38')
    p.rect(2, 8, 3, 1, '#dfb47c')
    p.rect(2, 4, 3, 4, '#fdf6e9')
    p.rect(4, 4, 1, 4, '#d8c29d')
    p.rect(3, 1, 1, 3, '#ffd98a')
    p.rect(3, 2, 1, 1, '#fffaf0')
    p.texture(scene, CANDLE_KEY)
  }
  // Draped warm fairy string wire + glass bulbs along upper oak beam (284x14)
  if (!scene.textures.exists(FAIRY_KEY)) {
    const p = new PixelArt(284, 14)
    for (let x = 0; x < 284; x++) {
      const seg = (x % 42) / 42
      const sag = Math.round(Math.sin(seg * Math.PI) * 3)
      p.rect(x, 2 + sag, 1, 1, '#523221')
    }
    for (const [bx, by] of FAIRY_BULBS) {
      const lx = bx - 18
      const ly = by - 12
      p.rect(lx - 1, ly - 1, 3, 1, '#6e4529')
      p.rect(lx - 1, ly, 3, 3, '#ffd98a')
      p.rect(lx, ly + 1, 1, 1, '#fffaf0')
    }
    p.texture(scene, FAIRY_KEY)
  }
}

function addRadial(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorInner: string,
  colorMid: string,
): void {
  const g = ctx.createRadialGradient(x, y, 1, x, y, radius)
  g.addColorStop(0, colorInner)
  g.addColorStop(0.45, colorMid)
  g.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * Dual-pass WebGL 2D interior lighting renderer (Stardew / Eastward style):
 * - Pass 1 (MULTIPLY lightmap): deep warm-indigo twilight shadow in corners with smooth luminous
 *   warm pools around fireplace, side-table candle, sconces, fairy lights, attic hatch, TV & moonlit window.
 * - Pass 2 (ADD bloom): subtle warm golden glow halos, diagonal window moonlight shaft & drifting hearth embers.
 */
export class InteriorLighting {
  private readonly lightTex: Phaser.Textures.CanvasTexture
  private readonly bloomTex: Phaser.Textures.CanvasTexture
  private readonly lightImg: Phaser.GameObjects.Image
  private readonly bloomImg: Phaser.GameObjects.Image
  private readonly firePulseImg: Phaser.GameObjects.Image
  private readonly embers: Ember[] = []
  private lastKey = ''

  constructor(private readonly scene: Phaser.Scene) {
    buildWarmFixtures(scene)
    if (!scene.textures.exists(FIRE_PULSE_KEY)) {
      const tex = scene.textures.createCanvas(FIRE_PULSE_KEY, 140, 110)!
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
      addRadial(tex.getContext(), 70, 55, 64, 'rgba(255, 178, 82, 0.72)', 'rgba(255, 126, 46, 0.28)')
      tex.refresh()
    }
    // Physical warm light fixtures (depth behind characters, zero collision changes)
    scene.add.image(18, 12, FAIRY_KEY).setOrigin(0).setDepth(3.6)
    scene.add.image(20, 52, SCONCE_KEY).setOrigin(0).setDepth(3.6)
    scene.add.image(291, 52, SCONCE_KEY).setOrigin(0).setDepth(3.6)
    scene.add.image(114, 159, CANDLE_KEY).setOrigin(0).setDepth(187.2)

    this.lightTex = this.ensureCanvas(LIGHTMAP_KEY)
    this.bloomTex = this.ensureCanvas(BLOOM_KEY)

    this.lightImg = scene.add.image(0, 0, LIGHTMAP_KEY)
      .setOrigin(0)
      .setDepth(410)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)

    this.bloomImg = scene.add.image(0, 0, BLOOM_KEY)
      .setOrigin(0)
      .setDepth(420)
      .setBlendMode(Phaser.BlendModes.ADD)

    // Pure-GPU breathing hearth firelight sprite (eliminates 12Hz Canvas2D lightmap re-uploads!)
    this.firePulseImg = scene.add.image(73, 102, FIRE_PULSE_KEY)
      .setOrigin(0.5)
      .setDepth(422)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    // 6 delicate warm fire embers drifting gently above the hearth
    for (let i = 0; i < 6; i++) {
      const bx = 65 + (i % 4) * 5
      const by = 92 - (i % 2) * 3
      const sprite = scene.add.rectangle(bx, by, 1, 1, i % 2 === 0 ? 0xffd98a : 0xff9d4a, 0)
        .setDepth(425)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.embers.push({
        sprite,
        baseX: bx,
        baseY: by,
        phase: i / 6,
        speed: 0.00022 + (i % 3) * 0.00005,
        drift: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 3)),
      })
    }
  }

  private ensureCanvas(key: string): Phaser.Textures.CanvasTexture {
    if (this.scene.textures.exists(key)) return this.scene.textures.get(key) as Phaser.Textures.CanvasTexture
    return this.scene.textures.createCanvas(key, W, H)!
  }

  update(state: InteriorLightState, force = false): void {
    const active = state.night > 0.02 || state.tvOn || state.boosted
    this.lightImg.setVisible(state.night > 0.02)
    this.bloomImg.setVisible(active)

    // Animate delicate hearth embers
    const emberVis = !state.reducedMotion && (state.night > 0.15 || state.boosted)
    for (const e of this.embers) {
      if (!emberVis) { e.sprite.setAlpha(0); continue }
      const t = ((state.elapsed * e.speed + e.phase) % 1 + 1) % 1
      const y = e.baseY - t * (state.boosted ? 26 : 18)
      const x = e.baseX + Math.sin(t * Math.PI * 2.5 + e.phase * 6) * e.drift
      e.sprite.setPosition(Math.round(x), Math.round(y))
      e.sprite.setAlpha(Math.sin(t * Math.PI) * (state.boosted ? 0.92 : 0.62 * Math.max(0.4, state.night)))
    }

    if (!active) { this.firePulseImg.setAlpha(0); return }
    // Pure-GPU 60FPS organic fireplace breathing (zero Canvas2D redraws or GPU uploads!)
    const flicker = state.reducedMotion
      ? 0
      : Math.sin(state.elapsed * 0.0065) * 0.06 + Math.sin(state.elapsed * 0.0145) * 0.035
    const boost = state.boosted ? 0.24 : 0
    this.firePulseImg
      .setScale(1 + flicker * 0.6 + boost * 0.55)
      .setAlpha(Math.max(boost * 0.75, state.night * (0.2 + flicker + boost * 0.6)))

    // Re-bake static interior lightmap ONLY when night/TV/boost actually changes (0 uploads/sec at idle!)
    const key = `${Math.round(state.night * 40)}:${state.tvOn ? state.tvChannel : -1}:${state.boosted ? 1 : 0}`
    if (!force && key === this.lastKey) return
    this.lastKey = key

    this.paintLightmap(state, state.boosted ? 0.14 : 0)
    this.paintBloom(state, state.boosted ? 0.14 : 0)
  }

  private paintLightmap(state: InteriorLightState, boost: number): void {
    const ctx = this.lightTex.getContext()
    const n = Phaser.Math.Clamp(state.night, 0, 1)

    // Deep warm-indigo ambient base (blends smoothly from #ffffff at day -> #6a5c86 at night, never dead gray)
    const ar = Math.round(255 - (255 - 106) * n)
    const ag = Math.round(255 - (255 - 92) * n)
    const ab = Math.round(255 - (255 - 134) * n)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgb(${ar},${ag},${ab})`
    ctx.fillRect(0, 0, W, H)

    if (n <= 0.02) { this.lightTex.refresh(); return }

    // Accumulate warm & cool practical light pools into the multiplicative lightmap
    ctx.globalCompositeOperation = 'lighter'

    // 1. Crackling fireplace hearth: rich golden-orange bounce across hearth, floorboards & left sofa
    const fireR = 136 * (1 + boost * 0.8)
    const fireA = Math.min(1, (0.78 + boost) * n)
    addRadial(ctx, 73, 106, fireR, `rgba(255, 198, 126, ${fireA})`, `rgba(218, 138, 78, ${fireA * 0.52})`)

    // 2. Side-table beeswax candle: warm reading pool bathing the sofa, rug & seated couple (no rug highlight clip)
    const candleA = 0.56 * n
    addRadial(ctx, 138, 170, 96, `rgba(255, 206, 138, ${candleA})`, `rgba(214, 152, 92, ${candleA * 0.44})`)

    // 3. Left & right brass wall sconces: balanced warm glow along both side walls & door entry
    const sconceA = 0.44 * n
    addRadial(ctx, 25, 58, 62, `rgba(255, 202, 130, ${sconceA})`, `rgba(204, 142, 86, ${sconceA * 0.42})`)
    addRadial(ctx, 295, 58, 68, `rgba(255, 202, 130, ${sconceA})`, `rgba(204, 142, 86, ${sconceA * 0.42})`)
    // Subtle warm entry rug wash near the cottage door
    addRadial(ctx, 266, 198, 66, `rgba(242, 194, 134, ${0.34 * n})`, `rgba(182, 132, 88, ${0.15 * n})`)

    // 4. Upper fairy string lights: gentle cozy golden ceiling & wall wash
    const fairyA = 0.24 * n
    for (const [bx, by] of FAIRY_BULBS) {
      addRadial(ctx, bx, by + 4, 38, `rgba(255, 214, 146, ${fairyA})`, `rgba(210, 156, 98, ${fairyA * 0.36})`)
    }

    // 5. Starlight Attic loft hatch spill down the oak ladder
    addRadial(ctx, 123, 28, 48, `rgba(255, 210, 138, ${0.38 * n})`, `rgba(212, 154, 88, ${0.2 * n})`)

    // 6. Cool silvery-blue moonlight streaming from the sea window onto the right floorboards
    addRadial(ctx, 258, 96, 68, `rgba(138, 178, 232, ${0.44 * n})`, `rgba(92, 132, 196, ${0.2 * n})`)

    // 7. Dynamic TV screen illumination onto rug & sofa when powered on
    if (state.tvOn) {
      const [tr, tg, tb] = TV_LIGHT_RGB[state.tvChannel] ?? TV_LIGHT_RGB[0]
      const tvA = 0.58 * n
      addRadial(ctx, 161, 98, 86, `rgba(${tr},${tg},${tb},${tvA})`, `rgba(${tr},${tg},${tb},${tvA * 0.38})`)
      // Keep the active TV screen crisp & self-luminous at night
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(148, 70, 27, 20)
    }

    // Keep the starry night window pane & moon un-darkened by interior shadows
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#f2f6ff'
    ctx.fillRect(242, 36, 39, 49)

    this.lightTex.refresh()
  }

  private paintBloom(state: InteriorLightState, boost: number): void {
    const ctx = this.bloomTex.getContext()
    ctx.clearRect(0, 0, W, H)
    const n = Phaser.Math.Clamp(state.night, 0, 1)
    ctx.globalCompositeOperation = 'lighter'

    // Warm golden hearth base bloom (layered with pure-GPU breathing firePulseImg)
    const fireBloom = Math.max(boost * 0.45, n * (0.12 + boost * 0.35))
    if (fireBloom > 0.01) {
      addRadial(ctx, 73, 98, 56, `rgba(255, 162, 68, ${fireBloom})`, `rgba(255, 118, 42, ${fireBloom * 0.42})`)
    }

    if (n > 0.04) {
      // Soft candlelight halo on side table + brass sconces
      addRadial(ctx, 117, 161, 20, `rgba(255, 204, 112, ${0.18 * n})`, `rgba(255, 164, 78, ${0.07 * n})`)
      addRadial(ctx, 24, 57, 18, `rgba(255, 200, 112, ${0.16 * n})`, `rgba(255, 158, 76, ${0.06 * n})`)
      addRadial(ctx, 295, 57, 18, `rgba(255, 200, 112, ${0.16 * n})`, `rgba(255, 158, 76, ${0.06 * n})`)
      // Warm fairy bulb halos
      for (const [bx, by] of FAIRY_BULBS) {
        addRadial(ctx, bx, by, 9, `rgba(255, 218, 134, ${0.22 * n})`, `rgba(255, 178, 92, ${0.07 * n})`)
      }
      // Subtle diagonal silvery-blue moonlight shaft from window onto floorboards
      ctx.save()
      const shaft = ctx.createLinearGradient(256, 40, 232, 142)
      shaft.addColorStop(0, `rgba(164, 204, 255, ${0.14 * n})`)
      shaft.addColorStop(0.55, `rgba(136, 182, 244, ${0.08 * n})`)
      shaft.addColorStop(1, 'rgba(136, 182, 244, 0)')
      ctx.fillStyle = shaft
      ctx.beginPath()
      ctx.moveTo(242, 42)
      ctx.lineTo(280, 42)
      ctx.lineTo(256, 142)
      ctx.lineTo(212, 142)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // Colored TV screen bloom when powered on
    if (state.tvOn) {
      const [tr, tg, tb] = TV_LIGHT_RGB[state.tvChannel] ?? TV_LIGHT_RGB[0]
      const a = 0.14 + n * 0.14
      addRadial(ctx, 161, 82, 34, `rgba(${tr},${tg},${tb},${a})`, `rgba(${tr},${tg},${tb},${a * 0.35})`)
    }

    this.bloomTex.refresh()
  }
}
