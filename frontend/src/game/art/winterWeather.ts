import Phaser from 'phaser'
import { ANCIENT_TREE, HOME, LAMPS, TOWER, WORLD } from './island'
import { islandLampStrength } from './islandLighting'

interface Snowflake {
  rect: Phaser.GameObjects.Rectangle
  x: number
  y: number
  vx: number
  vy: number
  swayAmp: number
  swayFreq: number
  phase: number
  near: boolean
  baseColor: number
  baseAlpha: number
}

const WARM_ZONES: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: HOME.x, y: HOME.y - 24, r: 64 },
  { x: HOME.x, y: HOME.y - 68, r: 38 },
  { x: TOWER.x, y: TOWER.y - 80, r: 52 },
  { x: ANCIENT_TREE.x, y: ANCIENT_TREE.y - 28, r: 56 },
  ...LAMPS.map(([lx, ly]) => ({ x: lx, y: ly - 24, r: 38 })),
]

/**
 * 凛冬主岛双层视差微雪天气系统（100% Pure-GPU 像素矩形，零运行期纹理上传、零非整数缩放）：
 * - 远景 1x1 轻雾小雪（慢飘） + 近景 2x2 细腻雪花（轻缓斜风摆动）
 * - 黄昏与夜晚飘进小屋暖窗、灯塔、路灯与古树微光圈内的雪花会自动泛起柔和暖金光
 * - 完整尊重 prefers-reduced-motion（开启减弱动画时定格为静谧稀疏雪景）
 */
export class WinterSnowWeather {
  private readonly flakes: Snowflake[] = []

  constructor(scene: Phaser.Scene) {
    const total = 86
    for (let i = 0; i < total; i++) {
      const near = i % 3 === 0
      const size = near ? 2 : 1
      const x = ((i * 73.13) % WORLD.width)
      const y = ((i * 51.77) % WORLD.height)
      const baseColor = near ? 0xfcfbf6 : (i % 2 === 0 ? 0xe4f1fa : 0xcde2f2)
      const baseAlpha = near ? 0.86 : 0.62
      const rect = scene.add
        .rectangle(Math.round(x), Math.round(y), size, size, baseColor, baseAlpha)
        .setDepth(5140)
      this.flakes.push({
        rect,
        x,
        y,
        vx: near ? -7 - (i % 4) * 1.6 : -4 - (i % 3) * 1.1,
        vy: near ? 15 + (i % 5) * 2.4 : 8.5 + (i % 4) * 1.6,
        swayAmp: near ? 8 + (i % 3) * 3 : 4 + (i % 2) * 2,
        swayFreq: 0.0012 + (i % 5) * 0.00025,
        phase: i * 1.37,
        near,
        baseColor,
        baseAlpha,
      })
    }
  }

  update(timeMs: number, deltaMs: number, hour: number, reducedMotion: boolean): void {
    const dt = Math.min(50, deltaMs) / 1000
    const lamp = islandLampStrength(hour)

    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i]
      if (!reducedMotion) {
        const sway = Math.sin(timeMs * f.swayFreq + f.phase) * f.swayAmp
        f.x += (f.vx + sway) * dt
        f.y += f.vy * dt
        if (f.y > WORLD.height + 3) {
          f.y = -3
          f.x = (f.x + WORLD.width * 0.37) % WORLD.width
        }
        if (f.x < -3) f.x += WORLD.width + 6
        else if (f.x > WORLD.width + 3) f.x -= WORLD.width + 6
      }

      const rx = Math.round(f.x)
      const ry = Math.round(f.y)
      let warmLit = false
      if (lamp > 0.12) {
        for (let z = 0; z < WARM_ZONES.length; z++) {
          const wz = WARM_ZONES[z]
          const dx = rx - wz.x
          const dy = ry - wz.y
          if (dx * dx + dy * dy <= wz.r * wz.r) {
            warmLit = true
            break
          }
        }
      }

      const targetColor = warmLit ? (f.near ? 0xfff0c4 : 0xffdf9e) : f.baseColor
      const twinkle = reducedMotion ? 1 : 0.82 + Math.sin(timeMs * 0.003 + f.phase) * 0.18
      const alpha = warmLit ? Math.min(0.96, f.baseAlpha + 0.12 * lamp) : f.baseAlpha * twinkle
      f.rect.setPosition(rx, ry).setFillStyle(targetColor, alpha)
    }
  }

  destroy(): void {
    for (const f of this.flakes) f.rect.destroy()
    this.flakes.length = 0
  }
}
