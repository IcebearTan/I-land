import Phaser from 'phaser'
import { hash2 } from '../art'
import { makeTexture } from '../pixels'
import { seasideCampAnchors, type SeasideCampLayout } from './seasideCamp'
import { celestialAt, seasideMoodAt } from './seasidePalette'

export interface SeasideAmbienceInput {
  width: number
  height: number
  layout: SeasideCampLayout
  hour: number
  elapsed: number
  leaning: boolean
  reducedMotion: boolean
}

const CLOUD_KEYS = [
  'seaside-cloud-a-v3',
  'seaside-cloud-b-v3',
  'seaside-cloud-c-v3',
  'seaside-cloud-d-v3',
] as const
const HEART_KEY = 'seaside-tiny-heart-v2'
const GULL_KEYS = ['seaside-gull-up-v2', 'seaside-gull-dn-v2'] as const

// 4 款原生 1:1 整数像素云朵（不同幅宽层次，彻底取代旧版非整数 setScale 1.05~1.5）
const CLOUD_SHAPES: readonly (readonly string[])[] = [
  [
    '..............xxxxxxxxxxxx..............',
    '........xxxxxxxxxxxxxxxxxxxxxxxx........',
    '....xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx....',
    '.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.',
    '..oooooooooooooooooooooooooooooooooooo..',
  ],
  [
    '..................xxxxxxxxxxxxxx................',
    '..........xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx........',
    '.....xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx...',
    '..xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.',
    '..oooooooooooooooooooooooooooooooooooooooooooo..',
  ],
  [
    '........xxxxxxxx........',
    '....xxxxxxxxxxxxxxxx....',
    '.xxxxxxxxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    '.oooooooooooooooooooooo.',
  ],
  [
    '..........xxxxxxxxxx..........',
    '.....xxxxxxxxxxxxxxxxxxxx.....',
    '.xxxxxxxxxxxxxxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    '..oooooooooooooooooooooooooo..',
  ],
]

const HEART_SHAPE = [
  '.x.x.',
  'xxxxx',
  'xxxxx',
  '.xxx.',
  '..x..',
]

const GULL_UP = [
  'x.....x',
  '.x...x.',
  '..xxx..',
]

const GULL_DN = [
  '.......',
  '..xxx..',
  'xx...xx',
]

function rgbToInt(c: readonly [number, number, number]): number {
  return (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2])
}

interface CloudObj {
  sprite: Phaser.GameObjects.Image
  baseX: number
  yRatio: number
  speed: number
}

interface WaveRibbon {
  sprite: Phaser.GameObjects.Rectangle
  xRatio: number
  wRatio: number
  phase: number
  layer: number
}

interface GlintObj {
  sprite: Phaser.GameObjects.Rectangle
  t: number
  spreadFactor: number
  phase: number
  onPath: boolean
  xRatio: number
}

interface StarObj {
  sprite: Phaser.GameObjects.Rectangle
  xRatio: number
  yRatio: number
  phase: number
  isHeart: boolean
  dx?: number
  dy?: number
}

interface FireflyObj {
  sprite: Phaser.GameObjects.Rectangle
  side: -1 | 1
  xOffset: number
  yOffset: number
  phase: number
  speed: number
}

interface SteamObj {
  sprite: Phaser.GameObjects.Rectangle
  cupIndex: 0 | 1
  phase: number
  speed: number
}

interface GullObj {
  sprite: Phaser.GameObjects.Image
  baseX: number
  yRatio: number
  speed: number
  phase: number
}

interface HeartMote {
  sprite: Phaser.GameObjects.Image
  phase: number
  offsetX: number
}

/**
 * 60 FPS 纯 GPU 海边活态氛围引擎：
 * 漂移云层、涌退拍岸浪沫、海面波光碎金、闪烁星河与偶发流星、
 * 远方滑翔海鸥、沙丘草丛萤火虫、热茶袅袅蒸汽与双人靠一会心动爱心。
 */
export class SeasideAmbience {
  private readonly enabled: boolean
  private readonly clouds: CloudObj[] = []
  private readonly waves: WaveRibbon[] = []
  private readonly glints: GlintObj[] = []
  private readonly stars: StarObj[] = []
  private readonly fireflies: FireflyObj[] = []
  private readonly steams: SteamObj[] = []
  private readonly gulls: GullObj[] = []
  private readonly hearts: HeartMote[] = []
  private readonly meteorHead?: Phaser.GameObjects.Rectangle
  private readonly meteorTail?: Phaser.GameObjects.Rectangle
  private readonly meteorGlow?: Phaser.GameObjects.Rectangle

  constructor(scene: Phaser.Scene) {
    // 兼容 Node 无完整 Phaser 对象的单测环境
    this.enabled = Boolean(
      scene.textures &&
        typeof scene.textures.exists === 'function' &&
        scene.add &&
        typeof scene.add.rectangle === 'function',
    )
    if (!this.enabled) return

    CLOUD_KEYS.forEach((key, idx) => {
      if (!scene.textures.exists(key)) {
        makeTexture(scene, key, CLOUD_SHAPES[idx] as string[], { x: '#ffffff', o: '#cfd8e6' })
      }
    })
    if (!scene.textures.exists(HEART_KEY)) {
      makeTexture(scene, HEART_KEY, HEART_SHAPE, { x: '#ffa3b5' })
    }
    if (!scene.textures.exists(GULL_KEYS[0])) {
      makeTexture(scene, GULL_KEYS[0], GULL_UP, { x: '#ffffff' })
    }
    if (!scene.textures.exists(GULL_KEYS[1])) {
      makeTexture(scene, GULL_KEYS[1], GULL_DN, { x: '#ffffff' })
    }

    // 1. 4 朵分层视差慢漂像素云（100% 原生 1:1 整数网格）
    const cloudSpecs: ReadonlyArray<readonly [number, number, number, number]> = [
      [0, 0.14, 0.34, 0.0022],
      [1, 0.56, 0.22, 0.0017],
      [2, 0.80, 0.60, 0.0028],
      [3, 0.36, 0.72, 0.0014],
    ]
    cloudSpecs.forEach(([shapeIdx, bx, yr, speed]) => {
      const sprite = scene.add
        .image(0, 0, CLOUD_KEYS[shapeIdx])
        .setOrigin(0.5)
        .setDepth(2)
        .setAlpha(0.72)
      this.clouds.push({ sprite, baseX: bx, yRatio: yr, speed })
    })

    // 2. 30 段柔缓涌退的拍岸浪花（双层错相形成呼吸海浪）
    for (let layer = 0; layer < 2; layer++) {
      const segs = 15
      for (let i = 0; i < segs; i++) {
        const sprite = scene.add
          .rectangle(0, 0, 20, layer === 0 ? 2 : 1, 0xfffaf0, 0)
          .setOrigin(0, 0.5)
          .setDepth(3 + layer)
        this.waves.push({
          sprite,
          xRatio: i / segs,
          wRatio: 1 / segs + 0.025,
          phase: i * 0.42 + layer * 2.1,
          layer,
        })
      }
    }

    // 3. 32 枚海面波光碎金 & 日月光路闪烁微粒
    for (let i = 0; i < 32; i++) {
      const onPath = i < 18
      const t = onPath ? (i + 0.5) / 18 : hash2(i, 311)
      const w = onPath ? Math.round(3 + t * 9) : Math.round(2 + t * 6)
      const sprite = scene.add
        .rectangle(0, 0, w, 1, 0xfff4d4, 0)
        .setDepth(5)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.glints.push({
        sprite,
        t,
        spreadFactor: (hash2(i, 317) - 0.5) * 1.4,
        phase: i * 0.93,
        onPath,
        xRatio: hash2(i, 331),
      })
    }

    // 4. 20 颗闪烁高空繁星 + 8 颗双人心形星座呼吸光点
    for (let i = 0; i < 20; i++) {
      const sprite = scene.add
        .rectangle(0, 0, 1, 1, i % 4 === 0 ? 0xffe4b8 : 0xedf4ff, 0)
        .setDepth(4)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.stars.push({
        sprite,
        xRatio: hash2(i, 419),
        yRatio: 0.08 + hash2(i, 431) * 0.68,
        phase: i * 1.37,
        isHeart: false,
      })
    }
    const heartPts: ReadonlyArray<readonly [number, number]> = [
      [-5, -2], [-2, -4], [1, -2], [4, -4], [7, -2], [5, 2], [1, 6], [-3, 2],
    ]
    heartPts.forEach(([dx, dy], i) => {
      const sprite = scene.add
        .rectangle(0, 0, 1, 1, 0xffd0de, 0)
        .setDepth(5)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.stars.push({ sprite, xRatio: 0.72, yRatio: 0.48, phase: i * 0.45, isHeart: true, dx, dy })
    })

    // 5. 夜空偶发浪漫流星（头部 + 两段渐隐微尾）
    this.meteorHead = scene.add.rectangle(0, 0, 2, 1, 0xfffbf0, 0).setDepth(5).setBlendMode(Phaser.BlendModes.ADD)
    this.meteorTail = scene.add.rectangle(0, 0, 7, 1, 0xffe6b8, 0).setDepth(5).setBlendMode(Phaser.BlendModes.ADD)
    this.meteorGlow = scene.add.rectangle(0, 0, 14, 1, 0xb8d4ff, 0).setDepth(5).setBlendMode(Phaser.BlendModes.ADD)

    // 6. 夜晚沙丘草丛与露台旁的 10 只暖金萤火虫
    for (let i = 0; i < 10; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1
      const sprite = scene.add
        .rectangle(0, 0, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 === 0 ? 0xffe696 : 0xd8f5a4, 0)
        .setDepth(15)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.fireflies.push({
        sprite,
        side,
        xOffset: 16 + hash2(i, 503) * 74,
        yOffset: 14 + hash2(i, 509) * 38,
        phase: i * 1.43,
        speed: 0.0006 + (i % 4) * 0.00014,
      })
    }

    // 7. 两只陶瓷热茶杯口袅袅上升的像素热气
    for (let i = 0; i < 6; i++) {
      const cupIndex: 0 | 1 = i < 3 ? 0 : 1
      const sprite = scene.add
        .rectangle(0, 0, 1, 1, 0xfff8ec, 0)
        .setDepth(14)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.steams.push({
        sprite,
        cupIndex,
        phase: (i % 3) / 3,
        speed: 0.00032 + (i % 2) * 0.00007,
      })
    }

    // 8. 白天/黄昏悠闲滑翔的 3 只海鸥
    const gullSpecs: ReadonlyArray<readonly [number, number, number]> = [
      [0.24, 0.56, 0.008],
      [0.32, 0.62, 0.0072],
      [0.68, 0.44, 0.0064],
    ]
    gullSpecs.forEach(([bx, yr, speed], i) => {
      const sprite = scene.add.image(0, 0, GULL_KEYS[0]).setOrigin(0.5).setDepth(6).setAlpha(0)
      this.gulls.push({ sprite, baseX: bx, yRatio: yr, speed, phase: i * 1.8 })
    })

    // 9. 两人「靠一会」时的 2 枚克制温柔的暖粉像素小爱心
    for (let i = 0; i < 2; i++) {
      const sprite = scene.add.image(0, 0, HEART_KEY).setOrigin(0.5).setDepth(25).setAlpha(0)
      this.hearts.push({ sprite, phase: i * 0.5, offsetX: i === 0 ? -5 : 5 })
    }
  }

  update(input: SeasideAmbienceInput): void {
    if (!this.enabled) return
    const { width, height, layout, hour, elapsed, leaning, reducedMotion } = input
    const m = seasideMoodAt(hour)
    const body = celestialAt(width, layout.horizon, hour)
    const t = reducedMotion ? 0 : elapsed
    const waterH = Math.max(1, layout.shore - layout.horizon)

    // 1. 慢漂像素云
    const cloudTint = rgbToInt(m.cloudLit)
    const cloudAlpha = 0.72 - m.night * 0.36
    for (const c of this.clouds) {
      const span = width + 80
      const x = (((c.baseX * span + t * c.speed) % span) + span) % span - 40
      const y = Math.round(layout.horizon * c.yRatio)
      c.sprite.setPosition(Math.round(x), y).setTint(cloudTint).setAlpha(cloudAlpha)
    }

    // 2. 60 FPS 柔缓拍岸潮汐浪沫
    const foamColor = rgbToInt(m.foam)
    for (const w of this.waves) {
      const x = Math.floor(w.xRatio * width)
      const segW = Math.ceil(w.wRatio * width) + 1
      const midX = x + segW * 0.5
      const curve = Math.round(4 * Math.sin((midX / Math.max(1, width)) * Math.PI) + 2 * Math.sin(midX / 52))
      const cycle = ((t * 0.00032 + w.layer * 0.5) % 1 + 1) % 1
      // 正弦推上沙滩再缓慢退回
      const surge = Math.sin(cycle * Math.PI)
      const localRipple = reducedMotion ? 0 : Math.sin(t * 0.0016 + w.phase) * 1.1
      const y = layout.shore + curve - 2 + surge * (w.layer === 0 ? 5.2 : 3.2) + localRipple
      const alpha = reducedMotion
        ? w.layer === 0 ? 0.42 : 0.18
        : Math.sin(cycle * Math.PI) * (w.layer === 0 ? 0.72 : 0.44) * (1 - m.night * 0.28)
      w.sprite.setPosition(x, Math.round(y)).setSize(segW, w.layer === 0 ? 2 : 1).setFillStyle(foamColor).setAlpha(alpha)
    }

    // 3. 海面波光碎金与日月光路微晃
    const glintColor = body.isSun ? (m.dusk > 0.3 ? 0xffcf82 : 0xfff2c8) : 0xe4eeff
    for (const g of this.glints) {
      const y = layout.horizon + 3 + Math.round(g.t * (waterH - 6))
      const twinkle = reducedMotion ? 0.55 : 0.25 + Math.pow(Math.sin(t * 0.0028 + g.phase) * 0.5 + 0.5, 2) * 0.75
      if (g.onPath) {
        if (!body.visible) {
          g.sprite.setAlpha(0)
          continue
        }
        const spread = 4 + g.t * 18
        const sway = reducedMotion ? 0 : Math.sin(t * 0.0014 + g.phase) * (1.2 + g.t * 2.5)
        const x = body.x + (layout.center - body.x) * g.t * 0.18 + g.spreadFactor * spread * 0.5 + sway
        const strength = (body.isSun ? 0.58 + m.warmth * 0.25 : 0.52) * (1 - g.t * 0.32)
        g.sprite.setPosition(Math.round(x), y).setFillStyle(glintColor).setAlpha(twinkle * strength)
      } else {
        const sway = reducedMotion ? 0 : Math.sin(t * 0.0011 + g.phase) * 2
        g.sprite
          .setPosition(Math.round(g.xRatio * width + sway), y)
          .setFillStyle(glintColor)
          .setAlpha(twinkle * (0.16 + m.dusk * 0.14 + m.night * 0.1))
      }
    }

    // 4. 闪烁星点与双人心形星座呼吸
    const nightVis = Math.max(0, (m.night - 0.32) / 0.68)
    for (const st of this.stars) {
      if (nightVis <= 0.02) {
        st.sprite.setAlpha(0)
        continue
      }
      const x = st.isHeart ? Math.round(width * st.xRatio) + (st.dx ?? 0) : Math.round(width * st.xRatio)
      const y = st.isHeart ? Math.round(layout.horizon * st.yRatio) + (st.dy ?? 0) : Math.round(layout.horizon * st.yRatio)
      const pulse = reducedMotion
        ? 0.7
        : st.isHeart
          ? 0.45 + (Math.sin(t * 0.0022 + st.phase) * 0.5 + 0.5) * 0.55
          : 0.2 + Math.pow(Math.sin(t * 0.0026 + st.phase) * 0.5 + 0.5, 2) * 0.8
      st.sprite.setPosition(x, y).setAlpha(pulse * nightVis * (st.isHeart ? 0.9 : 0.78))
    }

    // 5. 夜空偶发浪漫流星（每 9.5 秒在夜空划过 0.85 秒）
    if (this.meteorHead && this.meteorTail && this.meteorGlow) {
      if (nightVis > 0.35 && !reducedMotion) {
        const cycle = 9500
        const slot = Math.floor(t / cycle)
        const local = (t % cycle) / 850
        if (local >= 0 && local <= 1) {
          const startX = width * (0.18 + hash2(slot, 601) * 0.52)
          const startY = layout.horizon * (0.10 + hash2(slot, 607) * 0.24)
          const dir = slot % 2 === 0 ? 1 : -1
          const dist = 48
          const mx = startX + dir * dist * local
          const my = startY + 22 * local
          const fade = Math.sin(local * Math.PI) * nightVis
          const angle = Math.atan2(22, dir * dist)
          this.meteorHead.setPosition(Math.round(mx), Math.round(my)).setAlpha(fade * 0.95)
          this.meteorTail
            .setPosition(Math.round(mx - dir * 4), Math.round(my - 1.8))
            .setRotation(angle)
            .setAlpha(fade * 0.62)
          this.meteorGlow
            .setPosition(Math.round(mx - dir * 9), Math.round(my - 4.1))
            .setRotation(angle)
            .setAlpha(fade * 0.28)
        } else {
          this.meteorHead.setAlpha(0)
          this.meteorTail.setAlpha(0)
          this.meteorGlow.setAlpha(0)
        }
      } else {
        this.meteorHead.setAlpha(0)
        this.meteorTail.setAlpha(0)
        this.meteorGlow.setAlpha(0)
      }
    }

    // 6. 夜晚沙丘草丛暖金萤火虫
    const fireflyVis = Math.max(0, (Math.max(m.night, m.dusk * 0.65) - 0.22) / 0.78)
    for (const f of this.fireflies) {
      if (fireflyVis <= 0.02 || reducedMotion) {
        f.sprite.setAlpha(0)
        continue
      }
      const base = f.side < 0 ? f.xOffset : width - f.xOffset
      const baseY = height - f.yOffset
      const u = t * f.speed + f.phase
      const fx = base + Math.sin(u) * 8 + Math.cos(u * 0.6) * 3
      const fy = baseY + Math.cos(u * 1.3) * 5
      const glow = Math.pow(Math.sin(u * 2.1) * 0.5 + 0.5, 2)
      f.sprite.setPosition(Math.round(fx), Math.round(fy)).setAlpha(glow * fireflyVis * 0.88)
    }

    // 7. 成对热茶杯袅袅蒸汽
    const anchors = seasideCampAnchors(layout)
    for (const s of this.steams) {
      if (reducedMotion) {
        s.sprite.setAlpha(0)
        continue
      }
      const [cx, cy] = anchors.cups[s.cupIndex]
      const u = ((t * s.speed + s.phase) % 1 + 1) % 1
      const sx = cx + 2 + Math.sin(u * Math.PI * 2 + s.phase * 6) * 1.6
      const sy = cy - 1 - u * 9
      const a = Math.sin(u * Math.PI) * (0.45 + m.night * 0.2)
      s.sprite.setPosition(Math.round(sx), Math.round(sy)).setAlpha(a)
    }

    // 8. 白天/黄昏悠闲滑翔海鸥
    const gullVis = Math.max(0, 1 - m.night * 1.6)
    const gullTint = m.dusk > 0.35 ? 0xffe4c4 : 0xf4f0e8
    for (const g of this.gulls) {
      if (gullVis <= 0.05) {
        g.sprite.setAlpha(0)
        continue
      }
      const span = width + 40
      const x = (((g.baseX * span + t * g.speed) % span) + span) % span - 20
      const y = layout.horizon * g.yRatio + (reducedMotion ? 0 : Math.sin(t * 0.0018 + g.phase) * 3)
      const flap = reducedMotion ? 0 : Math.floor((t * 0.0032 + g.phase) % 2)
      g.sprite
        .setTexture(GULL_KEYS[flap])
        .setTint(gullTint)
        .setPosition(Math.round(x), Math.round(y))
        .setAlpha(gullVis * 0.72)
    }

    // 9. 双人「靠一会」头顶微小心动爱心漂浮
    for (const h of this.hearts) {
      if (!leaning || reducedMotion) {
        h.sprite.setAlpha(0)
        continue
      }
      const u = ((t * 0.00024 + h.phase) % 1 + 1) % 1
      const hx = layout.center + h.offsetX + Math.sin(u * Math.PI * 2) * 3
      const hy = layout.seatY - 30 - u * 16
      const a = Math.sin(u * Math.PI) * 0.76
      h.sprite.setPosition(Math.round(hx), Math.round(hy)).setAlpha(a)
    }
  }

  destroy(): void {
    for (const c of this.clouds) c.sprite.destroy()
    for (const w of this.waves) w.sprite.destroy()
    for (const g of this.glints) g.sprite.destroy()
    for (const st of this.stars) st.sprite.destroy()
    for (const f of this.fireflies) f.sprite.destroy()
    for (const s of this.steams) s.sprite.destroy()
    for (const g of this.gulls) g.sprite.destroy()
    for (const h of this.hearts) h.sprite.destroy()
    this.meteorHead?.destroy()
    this.meteorTail?.destroy()
    this.meteorGlow?.destroy()
  }
}
