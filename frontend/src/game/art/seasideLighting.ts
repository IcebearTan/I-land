import Phaser from 'phaser'
import { seasideCampAnchors, type SeasideCampLayout } from './seasideCamp'
import { celestialAt, seasideMoodAt } from './seasidePalette'

export interface SeasideLightInput {
  width: number
  height: number
  layout: SeasideCampLayout
  hour: number
  elapsed: number
  lighthouseHex: string
  leaning: boolean
  reducedMotion: boolean
}

const LIGHTMAP_KEY = 'seaside-lightmap-v2'
const RADIAL_WARM_KEY = 'seaside-gpu-warm-glow-v2'
const RADIAL_WHITE_KEY = 'seaside-gpu-white-glow-v2'
const HORIZON_SKY_GLOW_KEY = 'seaside-gpu-horizon-sky-v2'
const WATER_REFL_GLOW_KEY = 'seaside-gpu-water-refl-v2'
const BEAM_KEY = 'seaside-gpu-tower-beam-v2'
const MAX_LW = 320
const MAX_LH = 320

function parseHex(hex: string): [number, number, number] {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return [255, 217, 138]
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function hexToInt(hex: string): number {
  const [r, g, b] = parseHex(hex)
  return (r << 16) | (g << 8) | b
}

function drawRadial(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  inner: string,
  mid: string,
): void {
  if (rx <= 0 || ry <= 0) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, rx)
  g.addColorStop(0, inner)
  g.addColorStop(0.46, mid)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function ensureGpuTextures(scene: Phaser.Scene): boolean {
  if (!scene.textures || typeof scene.textures.createCanvas !== 'function') return false
  if (!scene.textures.exists(RADIAL_WARM_KEY)) {
    const tex = scene.textures.createCanvas(RADIAL_WARM_KEY, 96, 96)
    if (!tex) return false
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    drawRadial(tex.getContext(), 48, 48, 44, 44, 'rgba(255, 206, 118, 0.78)', 'rgba(248, 152, 68, 0.24)')
    tex.refresh()
  }
  if (!scene.textures.exists(RADIAL_WHITE_KEY)) {
    const tex = scene.textures.createCanvas(RADIAL_WHITE_KEY, 96, 96)
    if (!tex) return false
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    drawRadial(tex.getContext(), 48, 48, 44, 44, 'rgba(255, 255, 255, 0.88)', 'rgba(255, 255, 255, 0.28)')
    tex.refresh()
  }
  if (!scene.textures.exists(HORIZON_SKY_GLOW_KEY)) {
    const tex = scene.textures.createCanvas(HORIZON_SKY_GLOW_KEY, 128, 64)
    if (!tex) return false
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const ctx = tex.getContext()
    // Upper half-dome atmospheric horizon scatter (strictly above waterline y=64)
    drawRadial(ctx, 64, 64, 62, 54, 'rgba(255, 255, 255, 0.78)', 'rgba(255, 255, 255, 0.24)')
    drawRadial(ctx, 64, 64, 34, 24, 'rgba(255, 255, 255, 0.52)', 'rgba(255, 255, 255, 0.14)')
    tex.refresh()
  }
  if (!scene.textures.exists(WATER_REFL_GLOW_KEY)) {
    const tex = scene.textures.createCanvas(WATER_REFL_GLOW_KEY, 128, 64)
    if (!tex) return false
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const ctx = tex.getContext()
    // Lower half-cone water reflection sheen (strictly below waterline y=0)
    drawRadial(ctx, 64, 0, 56, 20, 'rgba(255, 255, 255, 0.72)', 'rgba(255, 255, 255, 0.22)')
    drawRadial(ctx, 64, 8, 34, 48, 'rgba(255, 255, 255, 0.44)', 'rgba(255, 255, 255, 0.12)')
    tex.refresh()
  }
  if (!scene.textures.exists(BEAM_KEY)) {
    const tex = scene.textures.createCanvas(BEAM_KEY, 160, 56)
    if (!tex) return false
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const ctx = tex.getContext()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 1; i <= 10; i++) {
      const t = i / 10
      const x = 6 + t * 140
      const r = 4 + t * 20
      const a = Math.pow(1 - t * 0.78, 1.3) * 0.22
      drawRadial(ctx, x, 28, r, r * 0.65, `rgba(255,255,255,${a})`, `rgba(255,255,255,${a * 0.32})`)
    }
    tex.refresh()
  }
  return true
}

/**
 * 60 FPS 纯 GPU WebGL 海边氛围光影层：
 * - Pass 1 (MULTIPLY): 昼夜柔光环境图，在黄昏/月夜为观海露台、串灯、马灯和人物罩上暖金光池。
 * - Pass 2 (ADD): 天体柔光、马灯火苗呼吸、7 颗串灯星芒、远方灯塔实时光晕与轻扫光束。
 */
export class SeasideLighting {
  private readonly enabled: boolean
  private readonly lightTex?: Phaser.Textures.CanvasTexture
  private readonly lightImg?: Phaser.GameObjects.Image
  private readonly horizonSkyGlow?: Phaser.GameObjects.Image
  private readonly celestialHalo?: Phaser.GameObjects.Image
  private readonly waterReflGlow?: Phaser.GameObjects.Image
  private readonly lanternHalo?: Phaser.GameObjects.Image
  private readonly campWarmth?: Phaser.GameObjects.Image
  private readonly towerHalo?: Phaser.GameObjects.Image
  private readonly towerBeam?: Phaser.GameObjects.Image
  private readonly bulbHalos: Phaser.GameObjects.Image[] = []
  private lastKey = ''

  constructor(scene: Phaser.Scene) {
    this.enabled = ensureGpuTextures(scene)
    if (!this.enabled) return

    this.lightTex = scene.textures.exists(LIGHTMAP_KEY)
      ? (scene.textures.get(LIGHTMAP_KEY) as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas(LIGHTMAP_KEY, MAX_LW, MAX_LH)!
    this.lightTex.setFilter(Phaser.Textures.FilterMode.LINEAR)

    // 盖在人物(depth 10-11)与背景之上，但用暖光池把露台和两人照暖
    this.lightImg = scene.add
      .image(0, 0, LIGHTMAP_KEY)
      .setOrigin(0)
      .setScale(2)
      .setDepth(20)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)

    // 地平线上方大气散射霞光带（严格停在天空半边，位于天体 1.4 与远山 1.8 之后）
    this.horizonSkyGlow = scene.add
      .image(0, 0, HORIZON_SKY_GLOW_KEY)
      .setOrigin(0.5, 1)
      .setDepth(1.1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    // 天体柔光晕（位于天体 1.4 之上、远山 1.8 之下，并由地平线严格裁切）
    this.celestialHalo = scene.add
      .image(0, 0, RADIAL_WHITE_KEY)
      .setOrigin(0.5)
      .setDepth(1.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    // 海面贴海倒影光带（严格停在海面半边，位于海面/远山脚前、露台与浪花之下）
    this.waterReflGlow = scene.add
      .image(0, 0, WATER_REFL_GLOW_KEY)
      .setOrigin(0.5, 0)
      .setDepth(1.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    this.campWarmth = scene.add
      .image(0, 0, RADIAL_WARM_KEY)
      .setOrigin(0.5)
      .setDepth(22)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    this.lanternHalo = scene.add
      .image(0, 0, RADIAL_WARM_KEY)
      .setOrigin(0.5)
      .setDepth(23)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    this.towerBeam = scene.add
      .image(0, 0, BEAM_KEY)
      .setOrigin(0, 0.5)
      .setDepth(21)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    this.towerHalo = scene.add
      .image(0, 0, RADIAL_WHITE_KEY)
      .setOrigin(0.5)
      .setDepth(23)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)

    for (let i = 0; i < 7; i++) {
      this.bulbHalos.push(
        scene.add
          .image(0, 0, RADIAL_WARM_KEY)
          .setOrigin(0.5)
          .setDepth(23)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0),
      )
    }
  }

  update(input: SeasideLightInput, force = false): void {
    if (!this.enabled || !this.lightImg || !this.lightTex) return
    const { width, height, layout, hour, elapsed, lighthouseHex, leaning, reducedMotion } = input
    const m = seasideMoodAt(hour)
    const anchors = seasideCampAnchors(layout)
    const body = celestialAt(width, layout.horizon, hour)
    const lampStrength = Math.max(m.night, m.dusk * 0.72)
    const leanBoost = leaning ? 0.14 : 0

    // 1. 仅在量化时段/尺寸/依靠状态变化时重烘焙静态 MULTIPLY 光照图
    const lw = Math.min(MAX_LW, Math.max(1, Math.ceil(width / 2)))
    const lh = Math.min(MAX_LH, Math.max(1, Math.ceil(height / 2)))
    const staticKey = [
      lw,
      lh,
      layout.seatY,
      Math.round(m.night * 28),
      Math.round(m.dusk * 20),
      leaning ? 1 : 0,
    ].join(':')
    if (force || staticKey !== this.lastKey) {
      this.lastKey = staticKey
      this.lightImg.setCrop(0, 0, lw, lh)
      const needsMultiply = m.night > 0.04 || m.dusk > 0.08
      this.lightImg.setVisible(needsMultiply)
      if (needsMultiply) {
        this.bakeLightmap(lw, lh, layout, anchors, m.night, m.dusk, leaning)
      }
    }

    // 2. 纯 GPU 60fps 呼吸光晕与灯塔扫光
    const flicker = reducedMotion
      ? 0
      : Math.sin(elapsed * 0.0041) * 0.055 + Math.sin(elapsed * 0.0097) * 0.025

    // 地平线大气霞光 / 月升辉带（仅覆盖天空半边，自然被远山剪影遮挡）
    const pulse = reducedMotion ? 1 : 0.96 + Math.sin(elapsed * 0.0014) * 0.04
    if (this.horizonSkyGlow) {
      if (body.horizonGlow > 0.02) {
        const skyTint = body.isSun
          ? (m.dusk > 0.25 ? 0xff9e54 : 0xffcb7a)
          : 0xc8ddff
        const sx = (body.isSun ? 1.45 + body.horizonGlow * 0.85 : 0.92 + body.horizonGlow * 0.35) * pulse
        const sy = (body.isSun ? 0.45 + body.horizonGlow * 0.34 : 0.34 + body.horizonGlow * 0.2) * pulse
        const alpha = (body.isSun ? 0.34 + m.warmth * 0.16 : 0.22 * Math.max(0.45, m.night)) * body.horizonGlow * pulse
        this.horizonSkyGlow
          .setPosition(body.x, layout.horizon)
          .setTint(skyTint)
          .setScale(sx, sy)
          .setAlpha(Math.min(0.55, alpha))
      } else {
        this.horizonSkyGlow.setAlpha(0)
      }
    }

    // 天体体积光晕（位于远山之下，且严格裁切在海平线之上）
    if (this.celestialHalo) {
      if (body.visible || body.horizonGlow > 0.05) {
        const tint = body.isSun ? (body.horizonGlow > 0.25 || m.dusk > 0.3 ? 0xffae60 : 0xffe4a0) : 0xeef4ff
        const scale = (body.isSun ? 1.05 + (m.dusk + body.horizonGlow) * 0.26 : 0.72 + body.horizonGlow * 0.14) * pulse
        const topY = body.y - 48 * scale
        const cropH = Math.max(0, Math.min(96, (layout.horizon - topY) / scale))
        if (cropH > 1) {
          const visWeight = Math.min(1, body.visibleRatio * 1.4 + body.horizonGlow * 0.45)
          const baseAlpha = body.isSun ? 0.22 + m.dusk * 0.15 + body.horizonGlow * 0.08 : 0.24 * Math.max(0.4, m.night)
          this.celestialHalo
            .setPosition(body.x, body.y)
            .setTint(tint)
            .setScale(scale)
            .setCrop(0, 0, 96, cropH)
            .setAlpha(Math.min(0.46, baseAlpha * visWeight * pulse))
        } else {
          this.celestialHalo.setAlpha(0)
        }
      } else {
        this.celestialHalo.setAlpha(0)
      }
    }

    // 海面贴海倒影辉光带（仅覆盖海面半边，紧贴地平线水波扩散，不溢上沙滩）
    if (this.waterReflGlow) {
      const waterH = Math.max(8, layout.shore - layout.horizon)
      if (body.reflectionStrength > 0.02) {
        const swayX = reducedMotion ? 0 : Math.sin(elapsed * 0.0011) * 1.4
        const reflTint = body.isSun
          ? (body.horizonGlow > 0.25 || m.dusk > 0.3 ? 0xffae5c : 0xffe09a)
          : 0xd0e2ff
        const sx = (body.isSun ? 0.92 + body.horizonGlow * 0.95 : 0.65 + body.horizonGlow * 0.45) * pulse
        const sy = Math.min(1.4, Math.max(0.52, (waterH / 64) * (0.82 + body.horizonGlow * 0.3)))
        const cropH = Math.max(2, Math.min(64, waterH / sy))
        const alpha = (body.isSun ? 0.22 + body.horizonGlow * 0.30 : 0.16 + body.horizonGlow * 0.18)
          * body.reflectionStrength
          * pulse
        this.waterReflGlow
          .setPosition(body.x + swayX, layout.horizon)
          .setTint(reflTint)
          .setScale(sx, sy)
          .setCrop(0, 0, 128, cropH)
          .setAlpha(Math.min(0.54, alpha))
      } else {
        this.waterReflGlow.setAlpha(0)
      }
    }

    // 露台整体暖金氛围光晕（柔和琥珀金，避免人物背后泛白过曝）
    if (this.campWarmth) {
      const a = (0.03 + lampStrength * 0.15 + leanBoost * 0.45) * (1 + flicker * 0.45)
      this.campWarmth
        .setPosition(layout.center, layout.seatY + 1)
        .setScale(1.75 + (leaning ? 0.12 : 0), 0.72)
        .setAlpha(Math.min(0.28, a))
    }

    // 左侧黄铜马灯温暖火苗呼吸
    if (this.lanternHalo) {
      const a = lampStrength > 0.05 ? (0.14 + lampStrength * 0.28) * (1 + flicker) : 0
      this.lanternHalo
        .setPosition(anchors.lanternX, anchors.lanternY - 5)
        .setScale(0.68 + flicker * 0.3, 0.5 + flicker * 0.22)
        .setAlpha(Math.max(0, a))
    }

    // 7 颗悬垂串灯独立微弱呼吸光晕
    for (let i = 0; i < this.bulbHalos.length; i++) {
      const halo = this.bulbHalos[i]
      const [bx, by] = anchors.bulbs[i]
      if (lampStrength <= 0.08) {
        halo.setAlpha(0)
        continue
      }
      const wave = reducedMotion ? 0.9 : 0.82 + Math.sin(elapsed * 0.0026 + i * 1.15) * 0.18
      halo
        .setPosition(bx, by + 2)
        .setScale(0.19 + wave * 0.04)
        .setAlpha((0.18 + lampStrength * 0.22 + leanBoost * 0.26) * wave)
    }

    // 远方灯塔实时信号光晕与轻柔海面扫光
    const towerX = Math.round(width * 0.94) + 2
    const towerY = layout.horizon - 16
    const towerTint = hexToInt(lighthouseHex)
    if (this.towerHalo && this.towerBeam) {
      if (lampStrength > 0.12) {
        const beat = reducedMotion ? 0.85 : 0.72 + Math.sin(elapsed * 0.0023) * 0.28
        this.towerHalo
          .setPosition(towerX, towerY)
          .setTint(towerTint)
          .setScale(0.28 + beat * 0.1)
          .setAlpha(lampStrength * 0.56 * beat)
        const angle = reducedMotion ? Math.PI - 0.12 : Math.PI - 0.16 + Math.sin(elapsed * 0.00075) * 0.14
        this.towerBeam
          .setPosition(towerX, towerY)
          .setTint(towerTint)
          .setRotation(angle)
          .setScale(0.72, 0.52)
          .setAlpha(lampStrength * 0.34 * (0.75 + beat * 0.25))
      } else {
        this.towerHalo.setAlpha(0)
        this.towerBeam.setAlpha(0)
      }
    }
  }

  private bakeLightmap(
    lw: number,
    lh: number,
    layout: SeasideCampLayout,
    anchors: ReturnType<typeof seasideCampAnchors>,
    night: number,
    dusk: number,
    leaning: boolean,
  ): void {
    if (!this.lightTex) return
    const ctx = this.lightTex.getContext()
    ctx.globalCompositeOperation = 'source-over'

    // 天空与远海保持通透清爽；仅在前景沙滩与人物处施以柔和暮色/绒蓝夜光并由营地灯火点亮
    const skyR = Math.round(255 - 12 * night)
    const skyG = Math.round(255 - 16 * night - 8 * dusk * (1 - night * 0.5))
    const skyB = Math.round(255 - 6 * night - 16 * dusk * (1 - night * 0.5))

    const landR = Math.round(255 - 102 * night - 4 * dusk * (1 - night * 0.4))
    const landG = Math.round(255 - 110 * night - 26 * dusk * (1 - night * 0.4))
    const landB = Math.round(255 - 66 * night - 42 * dusk * (1 - night * 0.4))

    const grad = ctx.createLinearGradient(0, 0, 0, lh)
    const shoreFrac = Math.max(0.2, Math.min(0.85, (layout.shore * 0.5) / Math.max(1, lh)))
    grad.addColorStop(0, `rgb(${skyR},${skyG},${skyB})`)
    grad.addColorStop(Math.max(0.05, shoreFrac - 0.12), `rgb(${skyR},${skyG},${skyB})`)
    grad.addColorStop(Math.min(0.98, shoreFrac + 0.08), `rgb(${landR},${landG},${landB})`)
    grad.addColorStop(1, `rgb(${Math.max(0, landR - 14)},${Math.max(0, landG - 14)},${Math.max(0, landB - 10)})`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, lw, lh)

    const lamp = Math.max(night, dusk * 0.65)
    if (lamp <= 0.04) {
      this.lightTex.refresh()
      return
    }

    ctx.globalCompositeOperation = 'lighter'
    const s = 0.5
    const boost = leaning ? 1.12 : 1.0

    // 1. 左侧黄铜马灯温暖大光池
    const lA = Math.min(0.92, 0.78 * lamp * boost)
    drawRadial(
      ctx,
      anchors.lanternX * s,
      (anchors.lanternY - 2) * s,
      46,
      26,
      `rgba(255, 214, 136, ${lA})`,
      `rgba(228, 156, 86, ${lA * 0.46})`,
    )

    // 2. 7 颗悬垂串灯把整座观海露台和两人温柔照亮
    const bA = Math.min(0.75, 0.42 * lamp * boost)
    for (const [bx, by] of anchors.bulbs) {
      drawRadial(
        ctx,
        bx * s,
        (by + 10) * s,
        24,
        20,
        `rgba(255, 218, 146, ${bA})`,
        `rgba(222, 160, 96, ${bA * 0.38})`,
      )
    }

    // 3. 露台中央柔和的共享暖晕（让人物轮廓和格子野餐毯在月夜下格外温馨）
    const cA = Math.min(0.8, (0.48 + (leaning ? 0.12 : 0)) * lamp)
    drawRadial(
      ctx,
      layout.center * s,
      layout.seatY * s,
      54,
      26,
      `rgba(255, 208, 138, ${cA})`,
      `rgba(218, 152, 92, ${cA * 0.4})`,
    )

    this.lightTex.refresh()
  }

  destroy(): void {
    this.lightImg?.destroy()
    this.horizonSkyGlow?.destroy()
    this.celestialHalo?.destroy()
    this.waterReflGlow?.destroy()
    this.campWarmth?.destroy()
    this.lanternHalo?.destroy()
    this.towerHalo?.destroy()
    this.towerBeam?.destroy()
    for (const h of this.bulbHalos) h.destroy()
    this.bulbHalos.length = 0
  }
}
