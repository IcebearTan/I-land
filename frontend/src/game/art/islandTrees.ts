import Phaser from 'phaser'
import { ANCIENT_TREE, ISLAND_TREES, type IslandTreeSpec } from './island'
import {
  ANCIENT_CANOPY_KEY,
  ANCIENT_MAT_KEY,
  ANCIENT_TRUNK_KEY,
  ancientOrnamentKey,
  type TreeOrnamentStyle,
} from './ancientTreeArt'
import { eventBus } from '../EventBus'

export interface LiveTree {
  id: string
  name: string
  x: number
  y: number
  kind: 'oak' | 'olive' | 'ancient'
  nearGarden: boolean
  canopy: Phaser.GameObjects.Image
  ornament?: Phaser.GameObjects.Image
  ornamentGlow?: Phaser.GameObjects.Ellipse
  baseX: number
  canopyBaseY: number
  phase: number
  amp: number
  shakeEnergy: number
  shakeTime: number
  lastShakeAt: number
}

interface BurstLeaf {
  img: Phaser.GameObjects.Image
  vx: number
  vy: number
  swayPhase: number
  age: number
  maxAge: number
}

interface DropAcorn {
  img: Phaser.GameObjects.Image
  x: number
  y: number
  vx: number
  vy: number
  groundY: number
  bounces: number
  age: number
  maxAge: number
}

interface StartledBird {
  img: Phaser.GameObjects.Image
  vx: number
  vy: number
  age: number
  maxAge: number
}

interface TreeFirefly {
  rect: Phaser.GameObjects.Rectangle
  vx: number
  vy: number
  phase: number
  age: number
  maxAge: number
}

const ORNAMENT_GLOW_COLOR: Record<TreeOrnamentStyle, number | null> = {
  windchime: null,
  anniversary: 0xffd98a,
  spring: 0xff7b66,
  qixi: 0xc9b6ff,
  midautumn: 0xffcf73,
  christmas: 0xffe099,
}

/**
 * 管理主岛百年古橡树（含节日挂饰、地面树荫与草席）以及全部 18 棵普通树的
 * 摇树回弹动画、落叶/橡果/惊鸟/萤火虫彩蛋与靠树乘凉锚点。
 */
export class IslandTreesController {
  readonly trees: LiveTree[] = []
  readonly ancient: LiveTree
  private ornamentStyle: TreeOrnamentStyle = 'windchime'
  private leaves: BurstLeaf[] = []
  private acorns: DropAcorn[] = []
  private birds: StartledBird[] = []
  private fireflies: TreeFirefly[] = []
  private dappledSpots: Array<{ rect: Phaser.GameObjects.Ellipse; bx: number; by: number; phase: number }> = []
  private ecoSeq = 0
  private restLeafClock = 0

  constructor(private readonly scene: Phaser.Scene, onTreeTap?: (tree: LiveTree) => void) {
    // 1. 百年古橡树地面大树荫、暖阳斑驳光斑与编织草席
    scene.add.ellipse(ANCIENT_TREE.x + 3, ANCIENT_TREE.y + 4, 86, 26, 0x2f5639, 0.24).setDepth(1.1)
    scene.add.ellipse(ANCIENT_TREE.x + 1, ANCIENT_TREE.y + 3, 66, 18, 0x264830, 0.16).setDepth(1.15)
    scene.add.image(ANCIENT_TREE.x - 2, ANCIENT_TREE.y + 11, ANCIENT_MAT_KEY).setOrigin(0.5, 0.5).setDepth(1.3)

    const spots: ReadonlyArray<readonly [number, number, number]> = [
      [-22, 6, 7], [18, 5, 6], [-10, 12, 5], [24, 11, 6], [6, 9, 5],
    ]
    for (let i = 0; i < spots.length; i++) {
      const [dx, dy, w] = spots[i]
      const rect = scene.add
        .ellipse(ANCIENT_TREE.x + dx, ANCIENT_TREE.y + dy, w, Math.max(2, Math.round(w * 0.45)), 0xf8ebad, 0.24)
        .setDepth(1.4)
      this.dappledSpots.push({ rect, bx: ANCIENT_TREE.x + dx, by: ANCIENT_TREE.y + dy, phase: i * 1.4 })
    }

    // 百年古树干 + 宽阔树冠 + 随风同步晃动的节日挂饰图层
    scene.add.image(ANCIENT_TREE.x, ANCIENT_TREE.y, ANCIENT_TRUNK_KEY).setOrigin(0.5, 1).setDepth(ANCIENT_TREE.y)
    const ancientCanopyY = ANCIENT_TREE.y - 31
    const ancientCanopy = scene.add
      .image(ANCIENT_TREE.x, ancientCanopyY, ANCIENT_CANOPY_KEY)
      .setOrigin(0.5, 0.84)
      .setDepth(ANCIENT_TREE.y + 18)
    const ornament = scene.add
      .image(ANCIENT_TREE.x, ancientCanopyY + 2, ancientOrnamentKey('windchime'))
      .setOrigin(0.5, 0.84)
      .setDepth(ANCIENT_TREE.y + 18.2)
    const ornamentGlow = scene.add
      .ellipse(ANCIENT_TREE.x, ANCIENT_TREE.y - 52, 86, 54, 0xffd98a, 0)
      .setDepth(5072)
      .setBlendMode(Phaser.BlendModes.ADD)

    this.ancient = {
      id: 'ancient-oak',
      name: '百年古树',
      x: ANCIENT_TREE.x,
      y: ANCIENT_TREE.y,
      kind: 'ancient',
      nearGarden: false,
      canopy: ancientCanopy,
      ornament,
      ornamentGlow,
      baseX: ANCIENT_TREE.x,
      canopyBaseY: ancientCanopyY,
      phase: 0.7,
      amp: 0.022,
      shakeEnergy: 0,
      shakeTime: 0,
      lastShakeAt: -9999,
    }
    this.trees.push(this.ancient)
    this.attachTapZone(this.ancient, 54, 62, -26, onTreeTap)

    // 2. 全岛 18 棵普通橡树 / 橄榄树
    ISLAND_TREES.forEach((spec: IslandTreeSpec, i: number) => {
      scene.add.ellipse(spec.x + 5, spec.y + 1, 38, 9, 0x345b40, 0.2).setDepth(1)
      scene.add.image(spec.x, spec.y, `${spec.kind}-trunk-v4`).setOrigin(0.5, 1).setDepth(spec.y)
      const canopyBaseY = spec.y - 22
      const canopy = scene.add
        .image(spec.x, canopyBaseY, `${spec.kind}-canopy-v4`)
        .setOrigin(0.5, 0.86)
        .setDepth(spec.y + 14)
      const live: LiveTree = {
        id: spec.id,
        name: spec.name,
        x: spec.x,
        y: spec.y,
        kind: spec.kind,
        nearGarden: Boolean(spec.nearGarden),
        canopy,
        baseX: spec.x,
        canopyBaseY,
        phase: spec.x * 0.022 + spec.y * 0.014 + i * 0.4,
        amp: 0.028 + (i % 3) * 0.005,
        shakeEnergy: 0,
        shakeTime: 0,
        lastShakeAt: -9999,
      }
      this.trees.push(live)
      this.attachTapZone(live, 30, 44, -20, onTreeTap)
    })
  }

  private attachTapZone(
    tree: LiveTree,
    width: number,
    height: number,
    offsetY: number,
    onTreeTap?: (tree: LiveTree) => void,
  ): void {
    if (!onTreeTap) return
    const zone = this.scene.add
      .zone(tree.x, tree.y + offsetY, width, height)
      .setInteractive({ useHandCursor: true })
      .setDepth(tree.y + 19)
    zone.on('pointerdown', () => onTreeTap(tree))
  }

  setOrnament(style: TreeOrnamentStyle): void {
    this.ornamentStyle = style
    const key = ancientOrnamentKey(style)
    if (this.ancient.ornament && this.scene.textures.exists(key)) {
      this.ancient.ornament.setTexture(key)
    }
    const glowCol = ORNAMENT_GLOW_COLOR[style]
    if (this.ancient.ornamentGlow && glowCol !== null) {
      this.ancient.ornamentGlow.setFillStyle(glowCol)
    }
  }

  findNearby(px: number, py: number): LiveTree | null {
    let best: LiveTree | null = null
    let bestDist = Infinity
    for (const tree of this.trees) {
      const radius = tree.kind === 'ancient' ? 40 : 28
      const d = Math.hypot(tree.x - px, tree.y - py)
      if (d < radius && d < bestDist) {
        best = tree
        bestDist = d
      }
    }
    return best
  }

  shadeSeatFor(tree: LiveTree): { x: number; y: number } {
    if (tree.kind === 'ancient') {
      return { x: tree.x - 1, y: tree.y + 13 }
    }
    return { x: tree.x, y: tree.y + 8 }
  }

  shake(tree: LiveTree, nowMs: number, hour: number, reducedMotion: boolean): boolean {
    if (nowMs - tree.lastShakeAt < 600) return false
    tree.lastShakeAt = nowMs
    tree.shakeEnergy = reducedMotion ? 0.3 : 1
    tree.shakeTime = 0
    eventBus.emit('TREE_SFX', { kind: tree.kind === 'ancient' ? 'chime' : 'rustle' })
    if (reducedMotion) return true

    const leafCount = tree.kind === 'ancient' ? 8 : 5
    const spreadX = tree.kind === 'ancient' ? 34 : 18
    for (let i = 0; i < leafCount; i++) {
      const key =
        tree.nearGarden && i % 3 === 0
          ? 'tree-petal-v1'
          : tree.kind === 'olive'
            ? 'tree-leaf-olive-v1'
            : 'tree-leaf-oak-v1'
      const lx = tree.x + (Math.random() - 0.5) * spreadX * 2
      const ly = tree.y - (tree.kind === 'ancient' ? 44 : 30) + (Math.random() - 0.5) * 14
      const img = this.scene.add.image(lx, ly, key).setDepth(tree.y + 22)
      this.leaves.push({
        img,
        vx: (Math.random() - 0.35) * 16,
        vy: 14 + Math.random() * 14,
        swayPhase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 1450 + Math.random() * 650,
      })
    }

    const isNight = hour < 5.8 || hour >= 19.2
    this.ecoSeq += 1
    if (isNight) {
      const count = tree.kind === 'ancient' ? 6 : 4
      for (let i = 0; i < count; i++) {
        const fx = tree.x + (Math.random() - 0.5) * spreadX * 1.4
        const fy = tree.y - 26 + (Math.random() - 0.5) * 16
        const rect = this.scene.add
          .rectangle(fx, fy, 2, 2, i % 2 === 0 ? 0xffe699 : 0xd4f49a, 0.92)
          .setDepth(5132)
          .setBlendMode(Phaser.BlendModes.ADD)
        this.fireflies.push({
          rect,
          vx: (Math.random() - 0.5) * 24,
          vy: -12 - Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          age: 0,
          maxAge: 1900 + Math.random() * 700,
        })
      }
    } else if (this.ecoSeq % 3 === 1) {
      // 滚落一颗小橡果/橄榄弹跳两下落入草地
      const dir = Math.random() < 0.5 ? -1 : 1
      const ax = tree.x + dir * (6 + Math.random() * 8)
      const ay = tree.y - 24
      const img = this.scene.add.image(ax, ay, 'tree-acorn-v1').setDepth(tree.y + 6)
      this.acorns.push({
        img,
        x: ax,
        y: ay,
        vx: dir * (16 + Math.random() * 10),
        vy: -18,
        groundY: tree.y + 5 + Math.random() * 5,
        bounces: 0,
        age: 0,
        maxAge: 2300,
      })
    } else if (this.ecoSeq % 3 === 2) {
      // 惊飞一只枝头小蓝鸟振翅掠过天空
      const dir = Math.random() < 0.5 ? -1 : 1
      const img = this.scene.add
        .image(tree.x + dir * 6, tree.y - (tree.kind === 'ancient' ? 50 : 34), 'tree-bird-0')
        .setFlipX(dir < 0)
        .setDepth(4400)
      this.birds.push({
        img,
        vx: dir * (46 + Math.random() * 14),
        vy: -20 - Math.random() * 10,
        age: 0,
        maxAge: 1850,
      })
    }
    return true
  }

  update(time: number, delta: number, hour: number, restingTreeId: string | null, reducedMotion: boolean): void {
    const dt = Math.min(50, delta) / 1000
    const daySun = hour >= 7.5 && hour <= 17.5 ? 1 : hour >= 6 && hour <= 18.8 ? 0.45 : 0
    for (const sp of this.dappledSpots) {
      if (daySun <= 0) {
        sp.rect.setAlpha(0)
        continue
      }
      const shift = reducedMotion ? 0 : Math.sin(time * 0.0014 + sp.phase) * 1.4
      sp.rect.setPosition(sp.bx + shift, sp.by + shift * 0.35).setAlpha(0.22 * daySun)
    }

    // 百年古树节日挂饰的夜晚柔光
    if (this.ancient.ornamentGlow) {
      const glowCol = ORNAMENT_GLOW_COLOR[this.ornamentStyle]
      const nightStrength = hour < 5.5 || hour >= 19.6 ? 1 : hour < 7.2 ? 0.4 : hour >= 17.6 ? (hour - 17.6) / 2 : 0
      if (glowCol === null || nightStrength <= 0.02) {
        this.ancient.ornamentGlow.setAlpha(0)
      } else {
        const pulse = reducedMotion ? 1 : 0.88 + Math.sin(time * 0.0024) * 0.12
        this.ancient.ornamentGlow.setAlpha(0.26 * nightStrength * pulse)
      }
    }

    // 每棵树的常态海风摆动 + 摇树回弹 + 靠树乘凉微透树冠
    for (const tree of this.trees) {
      const baseWave = reducedMotion
        ? 0
        : Math.sin(time * 0.0015 + tree.phase) + Math.sin(time * 0.0007 + tree.phase * 0.5) * 0.4
      let shakeRot = 0
      let shakeDx = 0
      if (tree.shakeEnergy > 0.005) {
        tree.shakeTime += dt
        tree.shakeEnergy *= Math.exp(-5.2 * dt)
        const osc = Math.sin(tree.shakeTime * 34)
        shakeRot = osc * 0.11 * tree.shakeEnergy
        shakeDx = osc * 2.4 * tree.shakeEnergy
      } else {
        tree.shakeEnergy = 0
      }

      const rot = baseWave * tree.amp + shakeRot
      const cx = tree.baseX + baseWave * 0.55 + shakeDx
      const targetAlpha = restingTreeId === tree.id ? 0.84 : 1
      tree.canopy.setRotation(rot).setX(cx).setAlpha(targetAlpha)
      if (tree.ornament) {
        tree.ornament.setRotation(rot * 1.06).setX(cx).setAlpha(targetAlpha)
      }
    }

    // 靠树乘凉时每隔几秒轻飘一片叶子
    if (restingTreeId && !reducedMotion) {
      this.restLeafClock += delta
      if (this.restLeafClock > 2800) {
        this.restLeafClock = 0
        const host = this.trees.find((t) => t.id === restingTreeId)
        if (host) {
          const key = host.kind === 'olive' ? 'tree-leaf-olive-v1' : 'tree-leaf-oak-v1'
          const img = this.scene.add
            .image(host.x + (Math.random() - 0.5) * 26, host.y - 34, key)
            .setDepth(host.y + 22)
          this.leaves.push({
            img,
            vx: 8 + Math.random() * 6,
            vy: 12 + Math.random() * 6,
            swayPhase: Math.random() * Math.PI * 2,
            age: 0,
            maxAge: 1800,
          })
        }
      }
    } else {
      this.restLeafClock = 0
    }

    // 更新落叶粒子
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const lf = this.leaves[i]
      lf.age += delta
      if (lf.age >= lf.maxAge) {
        lf.img.destroy()
        this.leaves.splice(i, 1)
        continue
      }
      const p = lf.age / lf.maxAge
      lf.img.x += (lf.vx + Math.sin(lf.age * 0.008 + lf.swayPhase) * 14) * dt
      lf.img.y += lf.vy * dt
      lf.img.setRotation(Math.sin(lf.age * 0.009 + lf.swayPhase) * 0.9)
      lf.img.setAlpha(p > 0.72 ? (1 - p) / 0.28 : 0.92)
    }

    // 更新弹跳橡果
    for (let i = this.acorns.length - 1; i >= 0; i--) {
      const ac = this.acorns[i]
      ac.age += delta
      if (ac.age >= ac.maxAge) {
        ac.img.destroy()
        this.acorns.splice(i, 1)
        continue
      }
      ac.vy += 120 * dt
      ac.x += ac.vx * dt
      ac.y += ac.vy * dt
      if (ac.y >= ac.groundY) {
        ac.y = ac.groundY
        if (ac.bounces < 2) {
          ac.vy = -Math.abs(ac.vy) * 0.44
          ac.vx *= 0.65
          ac.bounces += 1
        } else {
          ac.vy = 0
          ac.vx *= 0.85
        }
      }
      const p = ac.age / ac.maxAge
      ac.img.setPosition(Math.round(ac.x), Math.round(ac.y)).setAlpha(p > 0.74 ? (1 - p) / 0.26 : 1)
    }

    // 更新惊飞小鸟
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i]
      b.age += delta
      if (b.age >= b.maxAge) {
        b.img.destroy()
        this.birds.splice(i, 1)
        continue
      }
      const p = b.age / b.maxAge
      b.img.x += b.vx * dt
      b.img.y += (b.vy + Math.sin(b.age * 0.015) * 10) * dt
      const frame = Math.floor(b.age / 130) % 2
      b.img.setTexture(`tree-bird-${frame}`).setAlpha(p > 0.78 ? (1 - p) / 0.22 : 1)
    }

    // 更新夜晚摇树惊起的萤火虫
    for (let i = this.fireflies.length - 1; i >= 0; i--) {
      const f = this.fireflies[i]
      f.age += delta
      if (f.age >= f.maxAge) {
        f.rect.destroy()
        this.fireflies.splice(i, 1)
        continue
      }
      const p = f.age / f.maxAge
      f.rect.x += (f.vx + Math.sin(f.age * 0.007 + f.phase) * 12) * dt
      f.rect.y += f.vy * dt
      const twinkle = 0.55 + Math.sin(f.age * 0.014 + f.phase) * 0.45
      f.rect.setAlpha((p > 0.68 ? (1 - p) / 0.32 : 1) * twinkle)
    }
  }

  destroy(): void {
    for (const lf of this.leaves) lf.img.destroy()
    for (const ac of this.acorns) ac.img.destroy()
    for (const b of this.birds) b.img.destroy()
    for (const f of this.fireflies) f.rect.destroy()
    this.leaves = []
    this.acorns = []
    this.birds = []
    this.fireflies = []
  }
}
