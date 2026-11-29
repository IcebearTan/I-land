import Phaser from 'phaser'
import { GARDEN_BEDS, GARDEN_H, GARDEN_W } from './gardenArt'
import { seasideMoodAt } from './seasidePalette'

interface Butterfly {
  img: Phaser.GameObjects.Rectangle
  wingL: Phaser.GameObjects.Rectangle
  wingR: Phaser.GameObjects.Rectangle
  baseX: number
  baseY: number
  phase: number
  speed: number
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

/** 海风花圃 60FPS 纯 GPU 氛围动效（远海粼光、夜空星芒、彩蝶、萤火虫、风吹花瓣与照料粒子）。 */
export class GardenAmbience {
  private seaSparkles: SeaSparkle[] = []
  private skyStars: SeaSparkle[] = []
  private butterflies: Butterfly[] = []
  private fireflies: Firefly[] = []
  private petals: Petal[] = []
  private bursts: BurstParticle[] = []
  private scene: Phaser.Scene

  constructor(scene: Phaser.Scene) {
    this.scene = scene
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
    const bColors = [0xffcf6e, 0x9bd6f7, 0xf7a1b8]
    for (let i = 0; i < 3; i++) {
      const bed = GARDEN_BEDS[i * 2]
      const img = scene.add.rectangle(bed.x, bed.y - 16, 1, 2, 0x3b2117).setDepth(34)
      const wingL = scene.add.rectangle(bed.x - 1, bed.y - 16, 2, 2, bColors[i]).setDepth(34)
      const wingR = scene.add.rectangle(bed.x + 1, bed.y - 16, 2, 2, bColors[i]).setDepth(34)
      this.butterflies.push({ img, wingL, wingR, baseX: bed.x, baseY: bed.y - 18, phase: i * 2.1, speed: 0.7 + i * 0.22 })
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

    for (const b of this.butterflies) {
      const show = dayVis > 0.08 && hasBloom
      b.img.setVisible(show)
      b.wingL.setVisible(show)
      b.wingR.setVisible(show)
      if (!show) continue
      const t = reducedMotion ? b.phase : elapsedSec * b.speed + b.phase
      const x = b.baseX + Math.sin(t) * 28 + Math.cos(t * 0.6) * 14
      const y = b.baseY + Math.cos(t * 1.3) * 10
      const flap = reducedMotion ? 1 : Math.sin(elapsedSec * 14 + b.phase) > 0 ? 1 : 0.4
      b.img.setPosition(x, y).setAlpha(dayVis * 0.9)
      b.wingL.setPosition(x - 1.5, y - (flap > 0.5 ? 1 : 0)).setScale(1, flap).setAlpha(dayVis * 0.95)
      b.wingR.setPosition(x + 1.5, y - (flap > 0.5 ? 1 : 0)).setScale(1, flap).setAlpha(dayVis * 0.95)
    }

    for (const f of this.fireflies) {
      const show = nightVis > 0.1
      f.dot.setVisible(show)
      if (!show) continue
      const t = reducedMotion ? f.phase : elapsedSec * 0.9 + f.phase
      f.dot.setPosition(f.baseX + Math.sin(t) * 10, f.baseY + Math.cos(t * 1.3) * 6)
      const pulse = reducedMotion ? 0.65 : 0.35 + 0.65 * Math.max(0, Math.sin(elapsedSec * 2.4 + f.phase))
      f.dot.setAlpha(nightVis * pulse)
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
    for (const sp of this.seaSparkles) sp.dot.destroy()
    for (const st of this.skyStars) st.dot.destroy()
    for (const b of this.butterflies) { b.img.destroy(); b.wingL.destroy(); b.wingR.destroy() }
    for (const f of this.fireflies) f.dot.destroy()
    for (const p of this.petals) p.dot.destroy()
    for (const b of this.bursts) b.dot.destroy()
    this.bursts = []
  }
}
