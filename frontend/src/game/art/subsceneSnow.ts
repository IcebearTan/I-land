import Phaser from 'phaser'

export interface SnowRectBounds {
  x: number
  y: number
  w: number
  h: number
}

export interface SnowWarmZone {
  x: number
  y: number
  r: number
}

interface SubFlake {
  rect: Phaser.GameObjects.Rectangle
  rx: number
  ry: number
  vx: number
  vy: number
  swayAmp: number
  swayFreq: number
  phase: number
  near: boolean
  baseColor: number
  baseAlpha: number
}

/**
 * 阶段 3E 通用子场景纯 GPU 像素飘雪层（1x1 / 2x2 原生像素点，零纹理上传、零非整数缩放）：
 * 支持任意矩形裁剪区域（如一楼/二楼窗框后夹层）或全视口自适应尺寸，自动在暖光圈内泛金，
 * 完整尊重 prefers-reduced-motion。
 */
export class SubsceneSnowLayer {
  private readonly flakes: SubFlake[] = []
  private readonly enabled: boolean
  private bounds: SnowRectBounds

  constructor(
    scene: Phaser.Scene,
    bounds: SnowRectBounds,
    count: number,
    depth: number,
    allowLarge = true,
  ) {
    this.bounds = { ...bounds }
    this.enabled = Boolean(scene.add && typeof scene.add.rectangle === 'function')
    if (!this.enabled) return

    for (let i = 0; i < count; i++) {
      const near = allowLarge && i % 3 === 0
      const size = near ? 2 : 1
      const rx = ((i * 73.13) % Math.max(1, bounds.w))
      const ry = ((i * 51.77) % Math.max(1, bounds.h))
      const baseColor = near ? 0xfcfbf6 : i % 2 === 0 ? 0xe4f1fa : 0xcde2f2
      const baseAlpha = near ? 0.86 : 0.64
      const rect = scene.add
        .rectangle(Math.round(bounds.x + rx), Math.round(bounds.y + ry), size, size, baseColor, baseAlpha)
        .setDepth(depth)
      this.flakes.push({
        rect,
        rx,
        ry,
        vx: near ? -6.5 - (i % 4) * 1.4 : -3.8 - (i % 3) * 1.1,
        vy: near ? 14 + (i % 5) * 2.2 : 8.2 + (i % 4) * 1.5,
        swayAmp: near ? 6 + (i % 3) * 2.5 : 3.2 + (i % 2) * 1.6,
        swayFreq: 0.0012 + (i % 5) * 0.00025,
        phase: i * 1.37,
        near,
        baseColor,
        baseAlpha,
      })
    }
  }

  setVisible(visible: boolean): void {
    for (const f of this.flakes) f.rect.setVisible(visible)
  }

  setBounds(bounds: SnowRectBounds): void {
    this.bounds = { ...bounds }
  }

  update(
    timeMs: number,
    deltaMs: number,
    reducedMotion: boolean,
    warmStrength = 0,
    warmZones?: readonly SnowWarmZone[],
  ): void {
    if (!this.enabled) return
    const dt = Math.min(50, Math.max(0, deltaMs)) / 1000
    const { x, y, w, h } = this.bounds
    if (w <= 0 || h <= 0) return

    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i]
      if (!reducedMotion) {
        const sway = Math.sin(timeMs * f.swayFreq + f.phase) * f.swayAmp
        f.rx += (f.vx + sway) * dt
        f.ry += f.vy * dt
        if (f.ry >= h) {
          f.ry = 0
          f.rx = (f.rx + w * 0.37) % w
        }
        if (f.rx < 0) f.rx += w
        else if (f.rx >= w) f.rx -= w
      }
      const px = Math.round(x + (f.rx % w + w) % w)
      const py = Math.round(y + (f.ry % h + h) % h)
      let warmLit = false
      if (warmStrength > 0.12 && warmZones) {
        for (let z = 0; z < warmZones.length; z++) {
          const wz = warmZones[z]
          const dx = px - wz.x
          const dy = py - wz.y
          if (dx * dx + dy * dy <= wz.r * wz.r) {
            warmLit = true
            break
          }
        }
      }
      const color = warmLit ? (f.near ? 0xfff0c4 : 0xffdf9e) : f.baseColor
      const twinkle = reducedMotion ? 1 : 0.82 + Math.sin(timeMs * 0.003 + f.phase) * 0.18
      const alpha = warmLit ? Math.min(0.95, f.baseAlpha + 0.12 * warmStrength) : f.baseAlpha * twinkle
      f.rect.setPosition(px, py).setFillStyle(color, alpha)
    }
  }

  destroy(): void {
    for (const f of this.flakes) f.rect.destroy()
    this.flakes.length = 0
  }
}
