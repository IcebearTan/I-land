import Phaser from 'phaser'
import { ANCIENT_TREE, ISLAND_TREES, type IslandTreeSpec } from './island'
import {
  ANCIENT_CANOPY_KEY,
  ANCIENT_OAK_META,
  ANCIENT_TRUNK_KEY,
} from './ancientTreeArt'
import { ISLAND_TREE_KEYS, ISLAND_TREE_META, WINTER_ISLAND_KEYS } from '../../visual/artV2'
import { eventBus } from '../EventBus'
import type { CapsuleFieldTrace } from '../../capsules/types'

export interface LiveTree {
  id: string
  name: string
  x: number
  y: number
  kind: 'oak' | 'olive' | 'ancient'
  nearGarden: boolean
  canopy: Phaser.GameObjects.Image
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

interface RootTraceVisual {
  marker: Phaser.GameObjects.Image
  matureFlower: Phaser.GameObjects.Image | null
  matureFirefly: Phaser.GameObjects.Rectangle | null
  bx: number
  by: number
  phase: number
}

/**
 * 管理主岛百年古橡树（高精 16-bit 盘根古树 + 宽阔层次树荫与斑驳光斑）以及全部 18 棵普通树的
 * 摇树回弹动画、落叶/橡果/惊鸟/萤火虫彩蛋、靠树乘凉锚点与树根时间胶囊极简自然痕迹。
 */
export class IslandTreesController {
  readonly trees: LiveTree[] = []
  readonly ancient: LiveTree
  private leaves: BurstLeaf[] = []
  private acorns: DropAcorn[] = []
  private birds: StartledBird[] = []
  private fireflies: TreeFirefly[] = []
  private rootTraces = new Map<string, CapsuleFieldTrace>()
  private rootVisuals = new Map<string, RootTraceVisual>()
  private dappledSpots: Array<{ rect: Phaser.GameObjects.Ellipse; bx: number; by: number; phase: number }> = []
  private ecoSeq = 0
  private restLeafClock = 0
  private readonly winter: boolean

  constructor(private readonly scene: Phaser.Scene, onTreeTap?: (tree: LiveTree) => void, winter = false) {
    this.winter = winter
    // 1. 百年古橡树三层深浅树荫 + 落叶/雪影与暖阳斑驳光斑
    const shadeOuter = winter ? 0x6486ac : 0x22462d
    const shadeMid = winter ? 0x54769c : 0x1b3a25
    const shadeCore = winter ? 0x48688c : 0x16301f
    scene.add.ellipse(ANCIENT_TREE.x + 2, ANCIENT_TREE.y - 1, 126, 40, shadeOuter, 0.24).setDepth(1.05)
    scene.add.ellipse(ANCIENT_TREE.x + 1, ANCIENT_TREE.y - 2, 98, 28, shadeMid, 0.2).setDepth(1.12)
    scene.add.ellipse(ANCIENT_TREE.x, ANCIENT_TREE.y - 2, 68, 17, shadeCore, 0.16).setDepth(1.18)

    if (!winter) {
      const groundLeaves: ReadonlyArray<readonly [number, number, number]> = [
        [-34, 6, 0.2], [-22, 13, -0.35], [22, 11, 0.5], [38, 4, -0.25], [8, 15, 0.15],
      ]
      for (const [dx, dy, rot] of groundLeaves) {
        scene.add
          .image(ANCIENT_TREE.x + dx, ANCIENT_TREE.y + dy, 'tree-leaf-oak-v1')
          .setRotation(rot)
          .setAlpha(0.72)
          .setDepth(1.24)
      }
    }

    const spots: ReadonlyArray<readonly [number, number, number]> = [
      [-36, 4, 8], [-22, 10, 7], [-11, 15, 6], [6, 14, 7],
      [22, 11, 8], [35, 5, 7], [-28, -4, 6], [28, -3, 6],
    ]
    const spotColor = winter ? 0xfffaf0 : 0xf6e89f
    for (let i = 0; i < spots.length; i++) {
      const [dx, dy, w] = spots[i]
      const rect = scene.add
        .ellipse(ANCIENT_TREE.x + dx, ANCIENT_TREE.y + dy, w, Math.max(2, Math.round(w * 0.44)), spotColor, 0.22)
        .setDepth(1.32)
      this.dappledSpots.push({ rect, bx: ANCIENT_TREE.x + dx, by: ANCIENT_TREE.y + dy, phase: i * 1.15 })
    }

    // 百年古树干（盘根+树干+主枝，锚在地面 y=114/124）与宽阔层叠树冠（围绕主枝分叉 y=66/124 轻摆）
    const trunkOriginY = ANCIENT_OAK_META.trunkAnchorY / ANCIENT_OAK_META.height
    const canopyOriginY = ANCIENT_OAK_META.canopyPivotY / ANCIENT_OAK_META.height
    const canopyPivotOffset = ANCIENT_OAK_META.trunkAnchorY - ANCIENT_OAK_META.canopyPivotY

    scene.add
      .image(ANCIENT_TREE.x, ANCIENT_TREE.y, winter ? WINTER_ISLAND_KEYS.ancientOakTrunk : ANCIENT_TRUNK_KEY)
      .setOrigin(0.5, trunkOriginY)
      .setDepth(ANCIENT_TREE.y)
    const ancientCanopyY = ANCIENT_TREE.y - canopyPivotOffset
    const ancientCanopy = scene.add
      .image(ANCIENT_TREE.x, ancientCanopyY, winter ? WINTER_ISLAND_KEYS.ancientOakCanopy : ANCIENT_CANOPY_KEY)
      .setOrigin(0.5, canopyOriginY)
      .setDepth(ANCIENT_TREE.y + 22)

    this.ancient = {
      id: 'ancient-oak',
      name: '百年古树',
      x: ANCIENT_TREE.x,
      y: ANCIENT_TREE.y,
      kind: 'ancient',
      nearGarden: false,
      canopy: ancientCanopy,
      baseX: ANCIENT_TREE.x,
      canopyBaseY: ancientCanopyY,
      phase: 0.7,
      amp: 0.011,
      shakeEnergy: 0,
      shakeTime: 0,
      lastShakeAt: -9999,
    }
    this.trees.push(this.ancient)
    this.attachTapZone(this.ancient, 92, 92, -46, onTreeTap)

    // 2. 全岛 18 棵普通橡树 / 橄榄树（64x72 同画布双层 16-bit PNG，冬季自动切换覆雪冠与冷蓝雪影）
    const regTrunkOriginY = ISLAND_TREE_META.trunkAnchorY / ISLAND_TREE_META.height
    const regCanopyOriginY = ISLAND_TREE_META.canopyPivotY / ISLAND_TREE_META.height
    const regCanopyOffset = ISLAND_TREE_META.trunkAnchorY - ISLAND_TREE_META.canopyPivotY
    const regShadowCol = winter ? 0x6486ac : 0x345b40
    ISLAND_TREES.forEach((spec: IslandTreeSpec, i: number) => {
      const keys = ISLAND_TREE_KEYS[spec.kind]
      const canopyKey = winter
        ? (spec.kind === 'oak' ? WINTER_ISLAND_KEYS.oakCanopy : WINTER_ISLAND_KEYS.oliveCanopy)
        : keys.canopy
      scene.add.ellipse(spec.x + 4, spec.y + 1, 38, 9, regShadowCol, winter ? 0.24 : 0.2).setDepth(1)
      scene.add.image(spec.x, spec.y, keys.trunk).setOrigin(0.5, regTrunkOriginY).setDepth(spec.y)
      const canopyBaseY = spec.y - regCanopyOffset
      const canopy = scene.add
        .image(spec.x, canopyBaseY, canopyKey)
        .setOrigin(0.5, regCanopyOriginY)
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

  findNearby(px: number, py: number): LiveTree | null {
    let best: LiveTree | null = null
    let bestDist = Infinity
    for (const tree of this.trees) {
      const radius = tree.kind === 'ancient' ? 54 : 28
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
      return { x: tree.x - 14, y: tree.y + 9 }
    }
    return { x: tree.x, y: tree.y + 8 }
  }

  private rootAnchorFor(tree: LiveTree): { x: number; y: number } {
    if (tree.kind === 'ancient') {
      return { x: tree.x + 17, y: tree.y + 11 }
    }
    return { x: tree.x + 7, y: tree.y + 4 }
  }

  getTrace(treeId: string): CapsuleFieldTrace | undefined {
    return this.rootTraces.get(treeId)
  }

  syncCapsuleTraces(traces: CapsuleFieldTrace[]): void {
    const nextMap = new Map<string, CapsuleFieldTrace>()
    for (const t of traces) nextMap.set(t.tree_id, t)
    this.rootTraces = nextMap

    for (const [treeId, vis] of this.rootVisuals.entries()) {
      if (!nextMap.has(treeId)) {
        vis.marker.destroy()
        vis.matureFlower?.destroy()
        vis.matureFirefly?.destroy()
        this.rootVisuals.delete(treeId)
      }
    }

    for (const trace of traces) {
      const tree = this.trees.find((item) => item.id === trace.tree_id)
      if (!tree) continue
      const pos = this.rootAnchorFor(tree)
      const texKey = `capsule-trace-${trace.marker_style}`
      const existing = this.rootVisuals.get(trace.tree_id)
      if (existing) {
        if (this.scene.textures.exists(texKey)) existing.marker.setTexture(texKey)
        if (trace.mature_signal && !existing.matureFlower) {
          existing.matureFlower = this.scene.add
            .image(pos.x + 5, pos.y - 1, 'capsule-mature-flower')
            .setOrigin(0.5, 1)
            .setDepth(tree.y + 2.5)
          existing.matureFirefly = this.scene.add
            .rectangle(pos.x + 3, pos.y - 7, 2, 2, 0xffe699, 0)
            .setDepth(5130)
            .setBlendMode(Phaser.BlendModes.ADD)
        } else if (!trace.mature_signal && existing.matureFlower) {
          existing.matureFlower.destroy()
          existing.matureFirefly?.destroy()
          existing.matureFlower = null
          existing.matureFirefly = null
        }
        continue
      }

      const marker = this.scene.add
        .image(pos.x, pos.y, this.scene.textures.exists(texKey) ? texKey : 'capsule-trace-soil')
        .setOrigin(0.5, 1)
        .setDepth(tree.y + 2)
      let matureFlower: Phaser.GameObjects.Image | null = null
      let matureFirefly: Phaser.GameObjects.Rectangle | null = null
      if (trace.mature_signal) {
        matureFlower = this.scene.add
          .image(pos.x + 5, pos.y - 1, 'capsule-mature-flower')
          .setOrigin(0.5, 1)
          .setDepth(tree.y + 2.5)
        matureFirefly = this.scene.add
          .rectangle(pos.x + 3, pos.y - 7, 2, 2, 0xffe699, 0)
          .setDepth(5130)
          .setBlendMode(Phaser.BlendModes.ADD)
      }
      this.rootVisuals.set(trace.tree_id, {
        marker,
        matureFlower,
        matureFirefly,
        bx: pos.x,
        by: pos.y,
        phase: tree.phase * 1.7,
      })
    }
  }

  emitRootGlint(tree: LiveTree, reducedMotion: boolean): void {
    if (reducedMotion) return
    const pos = this.rootAnchorFor(tree)
    for (let i = 0; i < 6; i++) {
      const rect = this.scene.add
        .rectangle(
          pos.x + (Math.random() - 0.5) * 10,
          pos.y - 2 + (Math.random() - 0.5) * 4,
          2,
          2,
          i % 2 === 0 ? 0xffeb9c : 0xfff8dc,
          0.95,
        )
        .setDepth(5134)
        .setBlendMode(Phaser.BlendModes.ADD)
      this.fireflies.push({
        rect,
        vx: (Math.random() - 0.5) * 18,
        vy: -16 - Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 1100 + Math.random() * 450,
      })
    }
  }

  shake(tree: LiveTree, nowMs: number, hour: number, reducedMotion: boolean): boolean {
    if (nowMs - tree.lastShakeAt < 600) return false
    tree.lastShakeAt = nowMs
    tree.shakeEnergy = reducedMotion ? 0.3 : 1
    tree.shakeTime = 0
    eventBus.emit('TREE_SFX', { kind: 'rustle' })
    if (reducedMotion) return true

    const leafCount = tree.kind === 'ancient' ? (this.winter ? 14 : 10) : (this.winter ? 8 : 5)
    const spreadX = tree.kind === 'ancient' ? 48 : 18
    for (let i = 0; i < leafCount; i++) {
      const key = this.winter
        ? (i % 3 === 0 ? 'tree-ice-spark-v1' : 'tree-snow-puff-v1')
        : tree.nearGarden && i % 3 === 0
          ? 'tree-petal-v1'
          : tree.kind === 'olive'
            ? 'tree-leaf-olive-v1'
            : 'tree-leaf-oak-v1'
      const lx = tree.x + (Math.random() - 0.5) * spreadX * 2
      const ly = tree.y - (tree.kind === 'ancient' ? 62 : 30) + (Math.random() - 0.5) * 18
      const img = this.scene.add.image(lx, ly, key).setDepth(tree.y + 24)
      this.leaves.push({
        img,
        vx: (Math.random() - 0.42) * (this.winter ? 14 : 16),
        vy: (this.winter ? 16 : 14) + Math.random() * 14,
        swayPhase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: (this.winter ? 1250 : 1450) + Math.random() * 650,
      })
    }

    const isNight = hour < 5.8 || hour >= 19.2
    this.ecoSeq += 1
    if (this.winter) {
      // 冬季摇树：簌簌落雪伴随细碎冰晶微光，偶有枝头红胸知更鸟惊飞
      const sparkCount = tree.kind === 'ancient' ? 7 : 4
      for (let i = 0; i < sparkCount; i++) {
        const fx = tree.x + (Math.random() - 0.5) * spreadX * 1.6
        const fy = tree.y - (tree.kind === 'ancient' ? 54 : 28) + (Math.random() - 0.5) * 16
        const rect = this.scene.add
          .rectangle(fx, fy, 2, 2, i % 2 === 0 ? 0xfcfaf4 : 0xc8e8ff, 0.92)
          .setDepth(5132)
          .setBlendMode(Phaser.BlendModes.ADD)
        this.fireflies.push({
          rect,
          vx: (Math.random() - 0.5) * 20,
          vy: 10 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          age: 0,
          maxAge: 1350 + Math.random() * 550,
        })
      }
      if (!isNight && this.ecoSeq % 3 === 2) {
        const dir = Math.random() < 0.5 ? -1 : 1
        const img = this.scene.add
          .image(tree.x + dir * 6, tree.y - (tree.kind === 'ancient' ? 50 : 34), 'tree-robin-0')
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
        const scale = tree.kind === 'ancient' ? 0.58 : 1
        shakeRot = osc * 0.11 * scale * tree.shakeEnergy
        shakeDx = osc * 2.4 * scale * tree.shakeEnergy
      } else {
        tree.shakeEnergy = 0
      }

      const rot = baseWave * tree.amp + shakeRot
      const cx = tree.baseX + baseWave * (tree.kind === 'ancient' ? 0.35 : 0.55) + shakeDx
      const targetAlpha = restingTreeId === tree.id ? 0.88 : 1
      tree.canopy.setRotation(rot).setX(cx).setAlpha(targetAlpha)
    }

    // 靠树乘凉时每隔几秒轻飘一片叶子
    if (restingTreeId && !reducedMotion) {
      this.restLeafClock += delta
      if (this.restLeafClock > 2800) {
        this.restLeafClock = 0
        const host = this.trees.find((t) => t.id === restingTreeId)
        if (host) {
          const key = this.winter
            ? 'tree-snow-puff-v1'
            : (host.kind === 'olive' ? 'tree-leaf-olive-v1' : 'tree-leaf-oak-v1')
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
      const birdPrefix = this.winter ? 'tree-robin' : 'tree-bird'
      b.img.setTexture(`${birdPrefix}-${frame}`).setAlpha(p > 0.78 ? (1 - p) / 0.22 : 1)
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

    // 更新久未发现的树根微光萤火虫（仅夜间低掠树根）
    const isNight = hour < 5.8 || hour >= 19.2
    for (const vis of this.rootVisuals.values()) {
      if (!vis.matureFirefly) continue
      if (!isNight) {
        vis.matureFirefly.setAlpha(0)
        continue
      }
      const dx = reducedMotion ? 0 : Math.sin(time * 0.0018 + vis.phase) * 4
      const dy = reducedMotion ? 0 : Math.cos(time * 0.0023 + vis.phase) * 2.5
      const glow = 0.4 + (Math.sin(time * 0.004 + vis.phase) * 0.5 + 0.5) * 0.5
      vis.matureFirefly.setPosition(Math.round(vis.bx + 2 + dx), Math.round(vis.by - 8 + dy)).setAlpha(glow)
    }
  }

  destroy(): void {
    for (const lf of this.leaves) lf.img.destroy()
    for (const ac of this.acorns) ac.img.destroy()
    for (const b of this.birds) b.img.destroy()
    for (const f of this.fireflies) f.rect.destroy()
    for (const vis of this.rootVisuals.values()) {
      vis.marker.destroy()
      vis.matureFlower?.destroy()
      vis.matureFirefly?.destroy()
    }
    this.rootVisuals.clear()
    this.rootTraces.clear()
    this.leaves = []
    this.acorns = []
    this.birds = []
    this.fireflies = []
  }
}
