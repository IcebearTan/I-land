import Phaser from 'phaser'
import { GARDEN_FLOWERS_ATLAS, LOGIN_ART_KEYS, SEASIDE_ART_KEYS } from '../../visual/artV2'
import { isWinterSeason } from '../../visual/season'
import { GARDEN_BEDS, GARDEN_BLEED_X, GARDEN_CANVAS_W, GARDEN_H, GARDEN_PROPS, GARDEN_W } from './gardenArt'
import { butterflyFrameName, type ButterflyColor } from './gardenFlowers'
import { seasideMoodAt } from './seasidePalette'
import { SubsceneSnowLayer } from './subsceneSnow'

interface DriftingCloud {
  img: Phaser.GameObjects.Image
  speed: number
  baseX: number
}

interface Butterfly {
  img: Phaser.GameObjects.Image
  color: ButterflyColor
  baseX: number
  baseY: number
  phase: number
  speed: number
  lastOpen: boolean
}

interface Firefly {
  dot: Phaser.GameObjects.Rectangle
  baseX: number
  baseY: number
  phase: number
}

interface Petal {
  dot: Phaser.GameObjects.Rectangle
  vx: number
  vy: number
  phase: number
}

interface SeaSparkle {
  dot: Phaser.GameObjects.Rectangle
  phase: number
  speed: number
}

interface BurstParticle {
  dot: Phaser.GameObjects.Rectangle
  vx: number
  vy: number
  gravity: number
  life: number
  maxLife: number
}

/** 海风花圃 60FPS 纯 GPU 氛围动效（16-bit 漂云与弯月、远海粼光、夜空星芒、1:1 双帧彩蝶、萤火虫、花瓣与照料粒子）。 */
export class GardenAmbience {
  private clouds: DriftingCloud[] = []
  private moon: Phaser.GameObjects.Image
  private seaSparkles: SeaSparkle[] = []
  private skyStars: SeaSparkle[] = []
  private butterflies: Butterfly[] = []
  private fireflies: Firefly[] = []
  private petals: Petal[] = []
  private bursts: BurstParticle[] = []
  private winterSnow: SubsceneSnowLayer
  private scene: Phaser.Scene

  constructor(scene: Phaser.Scene) {
    this.scene = scene

    // 16-bit 共享像素漂云（1:1 整数网格，缓慢随海风东移）
    const cloudDefs: ReadonlyArray<readonly [number, number, string, number]> = [
      [-64, -14, LOGIN_ART_KEYS.cloudMed, 1.5],
      [28, 12, LOGIN_ART_KEYS.cloudMed, 1.8],
      [148, -28, LOGIN_ART_KEYS.cloudBig, 1.2],
      [256, 12, LOGIN_ART_KEYS.cloudSmall, 2.2],
      [346, -18, LOGIN_ART_KEYS.cloudMed, 1.6],
    ]
    for (const [cx, cy, key, speed] of cloudDefs) {
      const img = scene.add.image(cx, cy, key).setOrigin(0.5, 0.5).setDepth(1.5)
      this.clouds.push({ img, speed, baseX: cx })
    }

    // 16-bit 玉白弯月（与海面月光波纹中心 x=278 精准垂直对齐）
    this.moon = scene.add
      .image(278, 14, SEASIDE_ART_KEYS.moon)
      .setOrigin(0.5, 0.5)
      .setDepth(1.8)
      .setAlpha(0)

    // 远海粼光带（y = 38..51，随昼夜自动变色与轻柔闪烁）
    for (let i = 0; i < 12; i++) {
      const sx = -40 + i * 36 + (i % 2) * 10
      const sy = 38 + (i % 4) * 4
      const w = 5 + (i % 3) * 3
      const dot = scene.add.rectangle(sx, sy, w, 1, 0xfff8dc).setDepth(2).setAlpha(0.45)
      this.seaSparkles.push({ dot, phase: i * 0.9, speed: 1.8 + (i % 3) * 0.5 })
    }
    // 夜晚天空呼吸星芒（位于远海上方的可见天幕）
    for (const [idx, [sx, sy]] of [
      [-18, -32], [44, -22], [116, -38], [184, -26], [232, -40], [312, -18],
    ].entries()) {
      const dot = scene.add.rectangle(sx, sy, 2, 2, 0xfff7dc).setDepth(2).setAlpha(0)
      this.skyStars.push({ dot, phase: idx * 1.4, speed: 2.2 + (idx % 2) * 0.6 })
    }

    // 3 只 16-bit 原生 1:1 双帧彩蝶（展翅/收翅帧切换，零非整数缩放）
    const bColors: readonly ButterflyColor[] = ['gold', 'sky', 'pink']
    for (let i = 0; i < 3; i++) {
      const bed = GARDEN_BEDS[i * 2]
      const color = bColors[i]
      const img = scene.add
        .image(bed.x, bed.y - 16, GARDEN_FLOWERS_ATLAS, butterflyFrameName(color, true))
        .setOrigin(0.5, 0.5)
        .setDepth(34)
        .setVisible(false)
      this.butterflies.push({
        img,
        color,
        baseX: bed.x,
        baseY: bed.y - 18,
        phase: i * 2.1,
        speed: 0.7 + i * 0.22,
        lastOpen: true,
      })
    }

    for (let i = 0; i < 9; i++) {
      const x = 34 + (i * 31) % (GARDEN_W - 68)
      const y = 66 + ((i * 47) % 130)
      const dot = scene.add.rectangle(x, y, 2, 2, 0xffe484).setDepth(44).setAlpha(0)
      this.fireflies.push({ dot, baseX: x, baseY: y, phase: i * 1.3 })
    }

    const pColors = [0xffd8e4, 0xfff5d6, 0xd4ecff]
    for (let i = 0; i < 7; i++) {
      const dot = scene.add
        .rectangle((i * 49) % GARDEN_W, 50 + (i * 29) % 140, 2, 1, pColors[i % pColors.length])
        .setDepth(35)
        .setAlpha(0.75)
      this.petals.push({ dot, vx: 8 + (i % 3) * 3, vy: 5 + (i % 2) * 3, phase: i * 1.1 })
    }

    this.winterSnow = new SubsceneSnowLayer(
      scene,
      { x: -GARDEN_BLEED_X, y: -32, w: GARDEN_CANVAS_W, h: GARDEN_H + 92 },
      48,
      45,
      true,
    )
    this.winterSnow.setVisible(isWinterSeason())
  }

  burstWater(x: number, y: number, coNurtured: boolean): void {
    for (let i = 0; i < 12; i++) {
      const angle = -Math.PI * 0.8 + (i / 11) * Math.PI * 0.6
      const speed = 18 + (i % 4) * 7
      const col = i % 3 === 0 ? 0xffffff : 0x7fd4ff
      const dot = this.scene.add.rectangle(x + ((i % 3) - 1) * 4, y - 10, 2, 2, col).setDepth(46)
      this.bursts.push({
        dot,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        gravity: 68,
        life: 0,
        maxLife: 0.55 + (i % 3) * 0.1,
      })
    }
    if (coNurtured) this.burstCoNurture(x, y - 14)
  }

  burstPlant(x: number, y: number): void {
    for (let i = 0; i < 8; i++) {
      const col = i % 2 === 0 ? 0x8f5b36 : 0x91c968
      const dot = this.scene.add.rectangle(x + (i - 3.5) * 3, y + 2, 2, 2, col).setDepth(46)
      this.bursts.push({
        dot,
        vx: (i - 3.5) * 6,
        vy: -16 - (i % 3) * 6,
        gravity: 48,
        life: 0,
        maxLife: 0.48,
      })
    }
  }

  burstCoNurture(x: number, y: number): void {
    for (let i = 0; i < 10; i++) {
      const col = i % 2 === 0 ? 0xffeb94 : 0xf799b4
      const dot = this.scene.add.rectangle(x + ((i % 5) - 2) * 5, y, 2, 2, col).setDepth(47)
      this.bursts.push({
        dot,
        vx: ((i % 5) - 2) * 5,
        vy: -18 - (i % 3) * 5,
        gravity: -4,
        life: 0,
        maxLife: 0.9 + (i % 3) * 0.15,
      })
    }
  }

  burstHarvest(x: number, y: number, colorHex: string): void {
    const tint = parseInt(colorHex.replace('#', ''), 16) || 0xffe082
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      const sp = 14 + (i % 3) * 8
      const dot = this.scene.add.rectangle(x, y - 6, 2, 2, i % 3 === 0 ? 0xfff8dc : tint).setDepth(47)
      this.bursts.push({
        dot,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        gravity: 22,
        life: 0,
        maxLife: 0.72,
      })
    }
  }

  update(hour: number, elapsedSec: number, dtSec: number, hasBloom: boolean, reducedMotion: boolean): void {
    const mood = seasideMoodAt(hour)
    const dayVis = Math.max(0, 1 - mood.night * 1.4)
    const nightVis = Math.max(mood.night, mood.dusk * 0.6)

    // 16-bit 漂云随昼夜柔和染色与渐隐
    const cloudAlpha = Math.max(0, Math.min(0.92, (1 - mood.night * 1.55) * 0.92))
    const cloudTint = mood.dusk > 0.25 ? 0xffd2b8 : 0xffffff
    const minX = -GARDEN_BLEED_X - 40
    const maxX = GARDEN_W + GARDEN_BLEED_X + 40
    for (const c of this.clouds) {
      c.img.setVisible(cloudAlpha > 0.04)
      if (cloudAlpha <= 0.04) continue
      if (!reducedMotion) {
        c.img.x += c.speed * dtSec
        if (c.img.x > maxX) c.img.x = minX
      } else {
        c.img.x = c.baseX
      }
      c.img.setTint(cloudTint).setAlpha(cloudAlpha)
    }

    // 16-bit 玉白弯月夜晚柔和显现
    this.moon.setVisible(mood.night > 0.16).setAlpha(Math.min(0.95, Math.max(0, (mood.night - 0.16) * 1.25)))

    const seaTint = mood.night > 0.45 ? 0xd2e8ff : mood.dusk > 0.25 ? 0xffe0aa : 0xfffdf2
    for (const sp of this.seaSparkles) {
      const wave = reducedMotion ? 0.42 : 0.16 + 0.52 * Math.max(0, Math.sin(elapsedSec * sp.speed + sp.phase))
      sp.dot.setFillStyle(seaTint).setAlpha(wave)
    }
    for (const st of this.skyStars) {
      const show = mood.night > 0.2
      st.dot.setVisible(show)
      if (!show) continue
      const twinkle = reducedMotion ? 0.72 : 0.28 + 0.72 * Math.max(0, Math.sin(elapsedSec * st.speed + st.phase))
      st.dot.setAlpha(mood.night * twinkle)
    }

    const winter = isWinterSeason()
    for (const b of this.butterflies) {
      const show = !winter && dayVis > 0.08 && hasBloom
      b.img.setVisible(show)
      if (!show) continue
      const t = reducedMotion ? b.phase : elapsedSec * b.speed + b.phase
      const x = Math.round(b.baseX + Math.sin(t) * 28 + Math.cos(t * 0.6) * 14)
      const y = Math.round(b.baseY + Math.cos(t * 1.3) * 10)
      const open = reducedMotion ? true : Math.sin(elapsedSec * 14 + b.phase) > 0
      if (open !== b.lastOpen) {
        b.lastOpen = open
        b.img.setFrame(butterflyFrameName(b.color, open))
      }
      b.img.setPosition(x, y - (open ? 1 : 0)).setAlpha(dayVis * 0.96)
    }

    for (const f of this.fireflies) {
      const show = !winter && nightVis > 0.1
      f.dot.setVisible(show)
      if (!show) continue
      const t = reducedMotion ? f.phase : elapsedSec * 0.9 + f.phase
      f.dot.setPosition(f.baseX + Math.sin(t) * 10, f.baseY + Math.cos(t * 1.3) * 6)
      const pulse = reducedMotion ? 0.65 : 0.35 + 0.65 * Math.max(0, Math.sin(elapsedSec * 2.4 + f.phase))
      f.dot.setAlpha(nightVis * pulse)
    }

    this.winterSnow.setVisible(winter)
    if (winter) {
      this.winterSnow.update(elapsedSec * 1000, dtSec * 1000, reducedMotion, nightVis, [
        { x: GARDEN_PROPS.benchLantern.x, y: GARDEN_PROPS.benchLantern.y, r: 44 },
        { x: GARDEN_PROPS.basketCandle.x, y: GARDEN_PROPS.basketCandle.y, r: 38 },
        { x: 160, y: 58, r: 68 },
      ])
    }

    for (const p of this.petals) {
      p.dot.setVisible(!reducedMotion && hasBloom)
      if (reducedMotion || !hasBloom) continue
      let nx = p.dot.x + p.vx * dtSec + Math.sin(elapsedSec * 2 + p.phase) * 5 * dtSec
      let ny = p.dot.y + p.vy * dtSec
      if (nx > GARDEN_W + 6) nx = -4
      if (ny > GARDEN_H - 18) { ny = 48; nx = (nx + 73) % GARDEN_W }
      p.dot.setPosition(nx, ny).setAlpha(0.55 + (1 - mood.night) * 0.25)
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]
      b.life += dtSec
      if (b.life >= b.maxLife) {
        b.dot.destroy()
        this.bursts.splice(i, 1)
        continue
      }
      b.vy += b.gravity * dtSec
      b.dot.x += b.vx * dtSec
      b.dot.y += b.vy * dtSec
      b.dot.setAlpha(1 - b.life / b.maxLife)
    }
  }

  destroy(): void {
    for (const c of this.clouds) c.img.destroy()
    this.moon.destroy()
    for (const sp of this.seaSparkles) sp.dot.destroy()
    for (const st of this.skyStars) st.dot.destroy()
    for (const b of this.butterflies) b.img.destroy()
    for (const f of this.fireflies) f.dot.destroy()
    for (const p of this.petals) p.dot.destroy()
    for (const b of this.bursts) b.dot.destroy()
    this.winterSnow.destroy()
    this.bursts = []
  }
}
