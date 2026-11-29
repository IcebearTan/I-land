import Phaser from 'phaser'
import {
  GARDEN_BEDS,
  GARDEN_BLEED_TOP,
  GARDEN_BLEED_X,
  GARDEN_CANVAS_H,
  GARDEN_CANVAS_W,
  GARDEN_PROPS,
} from './gardenArt'
import { seasideMoodAt } from './seasidePalette'

const GLOW_KEY = 'garden-radial-glow'
const AMBIENT_KEY = 'garden-ambient-mul-v2'

function ensureRadialGlow(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW_KEY)) return
  const tex = scene.textures.createCanvas(GLOW_KEY, 96, 96)
  if (!tex) return
  const ctx = tex.getContext()
  const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46)
  g.addColorStop(0, 'rgba(255, 224, 152, 0.92)')
  g.addColorStop(0.36, 'rgba(252, 178, 92, 0.42)')
  g.addColorStop(0.72, 'rgba(242, 134, 62, 0.12)')
  g.addColorStop(1, 'rgba(242, 134, 62, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  tex.refresh()
}

function carvePool(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: string,
  outer: string,
): void {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r)
  g.addColorStop(0, inner)
  g.addColorStop(0.55, outer)
  g.addColorStop(1, 'rgba(255, 220, 160, 0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

/**
 * 海风花圃 60FPS 纯 GPU 双通道光影：
 * - Pass 1 (MULTIPLY): 仅在时段或发光花位变化时静态重绘 160×120 环境暗幕；
 * - Pass 2 (ADD): 提灯、花棚串灯、烛杯与夜光/星光盛开花朵的 60FPS 暖光呼吸精灵。
 */
export class GardenLighting {
  private ambientTex: Phaser.Textures.CanvasTexture
  private ambientImg: Phaser.GameObjects.Image
  private lanternHalo: Phaser.GameObjects.Image
  private candleHalo: Phaser.GameObjects.Image
  private bulbHalos: Phaser.GameObjects.Image[] = []
  private flowerHalos: Phaser.GameObjects.Image[] = []
  private lastBakeKey = ''

  constructor(scene: Phaser.Scene) {
    ensureRadialGlow(scene)
    this.ambientTex = (
      scene.textures.exists(AMBIENT_KEY)
        ? scene.textures.get(AMBIENT_KEY)
        : scene.textures.createCanvas(AMBIENT_KEY, GARDEN_CANVAS_W / 2, GARDEN_CANVAS_H / 2)
    ) as Phaser.Textures.CanvasTexture
    this.ambientImg = scene.add
      .image(-GARDEN_BLEED_X, -GARDEN_BLEED_TOP, AMBIENT_KEY)
      .setOrigin(0)
      .setDisplaySize(GARDEN_CANVAS_W, GARDEN_CANVAS_H)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(40)

    this.lanternHalo = scene.add
      .image(GARDEN_PROPS.benchLantern.x, GARDEN_PROPS.benchLantern.y, GLOW_KEY)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(42)

    this.candleHalo = scene.add
      .image(GARDEN_PROPS.basketCandle.x, GARDEN_PROPS.basketCandle.y, GLOW_KEY)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(42)

    for (const b of GARDEN_PROPS.bulbs) {
      this.bulbHalos.push(
        scene.add
          .image(b.x, b.y + 1, GLOW_KEY)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(43),
      )
    }

    for (const bed of GARDEN_BEDS) {
      this.flowerHalos.push(
        scene.add
          .image(bed.x, bed.y - 6, GLOW_KEY)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(42)
          .setVisible(false),
      )
    }
  }

  private bakeAmbient(night: number, dusk: number, glowMask: string): void {
    const key = `${Math.round(night * 20)}:${Math.round(dusk * 20)}:${glowMask}`
    if (key === this.lastBakeKey) return
    this.lastBakeKey = key

    const w = GARDEN_CANVAS_W / 2
    const h = GARDEN_CANVAS_H / 2
    const ox = GARDEN_BLEED_X / 2
    const oy = GARDEN_BLEED_TOP / 2
    const ctx = this.ambientTex.getContext()
    ctx.globalCompositeOperation = 'source-over'

    // 白天纯白（无遮暗），黄昏微暖蜜桃，夜晚绒蓝深庭
    const r = Math.round(255 - night * 130 + dusk * 12)
    const g = Math.round(255 - night * 118 - dusk * 28)
    const b = Math.round(255 - night * 72 - dusk * 44)
    ctx.fillStyle = `rgb(${Math.min(255, r)}, ${Math.max(102, g)}, ${Math.max(126, b)})`
    ctx.fillRect(0, 0, w, h)

    const lampStrength = Math.max(night, dusk * 0.55)
    if (lampStrength > 0.06) {
      ctx.globalCompositeOperation = 'lighter'
      carvePool(
        ctx,
        ox + GARDEN_PROPS.benchLantern.x / 2,
        oy + GARDEN_PROPS.benchLantern.y / 2,
        38,
        `rgba(255, 214, 146, ${(0.82 * lampStrength).toFixed(2)})`,
        `rgba(244, 172, 102, ${(0.34 * lampStrength).toFixed(2)})`,
      )
      carvePool(
        ctx,
        ox + GARDEN_PROPS.basketCandle.x / 2,
        oy + GARDEN_PROPS.basketCandle.y / 2,
        26,
        `rgba(255, 212, 148, ${(0.68 * lampStrength).toFixed(2)})`,
        `rgba(244, 168, 104, ${(0.28 * lampStrength).toFixed(2)})`,
      )
      for (const bulb of GARDEN_PROPS.bulbs) {
        carvePool(
          ctx,
          ox + bulb.x / 2,
          oy + bulb.y / 2 + 2,
          22,
          `rgba(255, 222, 154, ${(0.58 * lampStrength).toFixed(2)})`,
          `rgba(248, 178, 108, ${(0.24 * lampStrength).toFixed(2)})`,
        )
      }
      for (let i = 0; i < GARDEN_BEDS.length; i++) {
        if (glowMask[i] !== '1') continue
        carvePool(
          ctx,
          ox + GARDEN_BEDS[i].x / 2,
          oy + (GARDEN_BEDS[i].y - 4) / 2,
          19,
          `rgba(220, 240, 255, ${(0.48 * lampStrength).toFixed(2)})`,
          `rgba(180, 218, 255, ${(0.20 * lampStrength).toFixed(2)})`,
        )
      }
    }
    this.ambientTex.refresh()
  }

  update(
    hour: number,
    elapsedSec: number,
    glowSlots: boolean[],
    reducedMotion: boolean,
  ): void {
    const mood = seasideMoodAt(hour)
    const glowMask = GARDEN_BEDS.map((_, i) => (glowSlots[i] ? '1' : '0')).join('')
    this.bakeAmbient(mood.night, mood.dusk, glowMask)

    const lampOn = Math.max(mood.night, mood.dusk * 0.55)
    const wave = reducedMotion ? 0 : Math.sin(elapsedSec * 2.6) * 0.04 + Math.sin(elapsedSec * 5.9) * 0.02

    this.lanternHalo
      .setVisible(lampOn > 0.04)
      .setScale(0.76 + wave * 0.4)
      .setAlpha(Math.min(0.46, lampOn * 0.42 + wave))

    this.candleHalo
      .setVisible(lampOn > 0.04)
      .setScale(0.44 + wave * 0.3)
      .setAlpha(Math.min(0.36, lampOn * 0.32 + wave))

    for (let i = 0; i < this.bulbHalos.length; i++) {
      const bWave = reducedMotion ? 0 : Math.sin(elapsedSec * 2.1 + i * 1.15) * 0.035
      this.bulbHalos[i]
        .setVisible(lampOn > 0.04)
        .setScale(0.24 + bWave * 0.3)
        .setAlpha(Math.min(0.38, lampOn * 0.34 + bWave))
    }

    for (let i = 0; i < this.flowerHalos.length; i++) {
      const on = Boolean(glowSlots[i])
      const fWave = reducedMotion ? 0 : Math.sin(elapsedSec * 1.9 + i * 0.9) * 0.04
      this.flowerHalos[i]
        .setVisible(on)
        .setScale(0.32 + fWave * 0.4)
        .setAlpha(on ? (0.12 + mood.night * 0.24 + fWave) : 0)
        .setTint(0xd8f0ff)
    }
  }

  destroy(): void {
    this.ambientImg.destroy()
    this.lanternHalo.destroy()
    this.candleHalo.destroy()
    for (const h of this.bulbHalos) h.destroy()
    for (const h of this.flowerHalos) h.destroy()
  }
}
