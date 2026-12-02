import type Phaser from 'phaser'
import { GROVE_ART_KEYS, WINTER_SUBSCENE_KEYS } from '../../visual/artV2'
import { getActiveSeason, isWinterSeason } from '../../visual/season'
import { hash2 } from '../art'
import { groveSpriteTints, paintGroveBackdrop } from './groveBackdrop'
import { groveLayout } from './groveNavigation'
import { seasideMoodAt } from './seasidePalette'
import { SubsceneSnowLayer } from './subsceneSnow'

export const GROVE_MAX = 640
export const GROVE_BACKDROP = 'grove-panorama-v1'
const lastPaintByScene = new WeakMap<Phaser.Scene, string>()

export interface GroveEffectsUpdate {
  width: number
  height: number
  hour: number
  elapsed: number
  seatedCount: number
  leaningCount: number
  leaning: boolean
  reducedMotion: boolean
  force?: boolean
}

export interface GroveEffectsController {
  update: (params: GroveEffectsUpdate) => void
  burstLeaves: (originX: number, originY: number) => void
  burstSitPuff: (originX: number, originY: number) => void
  destroy: () => void
}

export function createGroveArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(GROVE_BACKDROP)) {
    const tex = scene.textures.createCanvas(GROVE_BACKDROP, GROVE_MAX, GROVE_MAX)
    tex?.refresh()
  }
}

/** 16-bit 精修《古树荫下》环境基底：Bayer 抖动天空、三层远林、有机树荫草甸与苔藓步石。 */
export function paintGrove(scene: Phaser.Scene, width: number, height: number, hour: number): void {
  const paintKey = `${getActiveSeason()}:${width}x${height}:${Math.round(hour * 60)}`
  if (lastPaintByScene.get(scene) === paintKey && scene.textures.exists(GROVE_BACKDROP)) return
  lastPaintByScene.set(scene, paintKey)

  const tex = (
    scene.textures.exists(GROVE_BACKDROP)
      ? scene.textures.get(GROVE_BACKDROP)
      : scene.textures.createCanvas(GROVE_BACKDROP, GROVE_MAX, GROVE_MAX)
  ) as Phaser.Textures.CanvasTexture | null
  if (!tex) return
  const ctx = tex.getContext()
  ctx.clearRect(0, 0, GROVE_MAX, GROVE_MAX)
  paintGroveBackdrop(ctx, Math.min(width, GROVE_MAX), Math.min(height, GROVE_MAX), hour)
  tex.refresh()
}

/** 绘制 16-bit 精致像素小红心（纯 1px 点阵构成，无抗锯齿矢量圆）。 */
function drawPixelHeart(g: Phaser.GameObjects.Graphics, fill: number, highlight: number, outline: number): void {
  g.clear()
  const rows = [
    '..oo.oo..',
    '.oHHoFFo.',
    'oHFFFFFFo',
    'oFFFFFFFo',
    '.oFFFFFo.',
    '..oFFFo..',
    '...oFo...',
    '....o....',
  ]
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c]
      if (ch === '.') continue
      g.fillStyle(ch === 'o' ? outline : ch === 'H' ? highlight : fill, 1)
      g.fillRect(c - 4, r - 4, 1, 1)
    }
  }
}

/**
 * 16-bit 分层古树与前景景物 + 60fps 活态光影层：
 * 百年古树干/俯垂叶冠、编织野餐地毯、树桩清茶、玻璃罐灯、4 阶柔和罐灯暖晕、
 * 树荫斑驳光斑、温茶热气、飘落橡树叶、萤火虫与并肩轻靠像素暖心。
 */
export function createGroveEffects(scene: Phaser.Scene): GroveEffectsController {
  // 1. 阶段二 16-bit 分层 PNG 场景主角与前景小景（全部原生 1:1 像素，零缩放畸变）
  const winterInit = isWinterSeason()
  const oakTrunk = scene.add
    .image(0, 0, winterInit && scene.textures.exists(WINTER_SUBSCENE_KEYS.groveOakTrunk) ? WINTER_SUBSCENE_KEYS.groveOakTrunk : GROVE_ART_KEYS.trunk)
    .setOrigin(0.5, 114 / 130)
    .setDepth(2)
  const picnicMat = scene.add
    .image(0, 0, winterInit && scene.textures.exists(WINTER_SUBSCENE_KEYS.groveMat) ? WINTER_SUBSCENE_KEYS.groveMat : GROVE_ART_KEYS.mat)
    .setOrigin(0.5, 20 / 36)
    .setDepth(3)
  const stumpShadow = scene.add.ellipse(0, 0, 22, 7, winterInit ? 0x6486ac : 0x223d25, 0.42).setDepth(4)
  const teaStump = scene.add.image(0, 0, GROVE_ART_KEYS.teaStump).setOrigin(0.5, 20 / 24).setDepth(16)
  const jarShadow = scene.add.ellipse(0, 0, 14, 5, winterInit ? 0x6486ac : 0x223d25, 0.42).setDepth(4)
  const jarLantern = scene.add.image(0, 0, GROVE_ART_KEYS.jarLantern).setOrigin(0.5, 16 / 18).setDepth(16)

  // 顶部俯垂古橡树叶幕（单张 640×238 无缝全宽 Indexed PNG，零拼接缝、直接锚定树干顶端）
  const canopyTopCap = scene.add.rectangle(0, 0, GROVE_MAX, 16, winterInit ? 0x1c3632 : 0x254632, 1).setOrigin(0, 0).setDepth(41).setVisible(false)
  const canopyCenter = scene.add
    .image(0, 0, winterInit && scene.textures.exists(WINTER_SUBSCENE_KEYS.groveOakCanopy) ? WINTER_SUBSCENE_KEYS.groveOakCanopy : GROVE_ART_KEYS.canopy)
    .setOrigin(0.5, 0)
    .setDepth(42)

  // 圣诞期古树俯垂叶幕 6 枚锻造黄铜星光吊饰（1:1 原生像素）+ 凛冬微雪层
  const starOffsets: ReadonlyArray<readonly [number, number]> = [
    [-116, 152], [-68, 144], [-22, 138], [26, 140], [74, 146], [118, 152],
  ]
  const starOrnaments = scene.textures.exists(WINTER_SUBSCENE_KEYS.groveStarOrnament)
    ? starOffsets.map(([dx, dy], i) => ({
        img: scene.add.image(0, 0, WINTER_SUBSCENE_KEYS.groveStarOrnament).setOrigin(0.5, 0).setDepth(43).setVisible(false),
        dx,
        dy,
        phase: i * 1.15,
      }))
    : []
  const winterSnow = new SubsceneSnowLayer(scene, { x: 0, y: 0, w: 320, h: 240 }, 44, 46, true)
  winterSnow.setVisible(winterInit)
  let lastSeason = getActiveSeason()
  let lastElapsed = 0

  // 2. 树荫斑驳光斑
  const spots: Array<{ el: Phaser.GameObjects.Ellipse; fx: number; fy: number; phase: number }> = []
  const spotDefs: ReadonlyArray<readonly [number, number, number]> = [
    [-0.24, 0.08, 12], [-0.14, 0.16, 10], [-0.04, 0.22, 11],
    [0.10, 0.18, 12], [0.22, 0.11, 10], [0.28, 0.24, 9], [-0.28, 0.25, 9],
  ]
  for (let i = 0; i < spotDefs.length; i++) {
    const [fx, fy, w] = spotDefs[i]
    const el = scene.add.ellipse(0, 0, w, Math.round(w * 0.44), 0xf7eb9e, 0).setDepth(4.5)
    spots.push({ el, fx, fy, phase: i * 1.1 })
  }

  // 3. 4 阶柔和罐灯暖晕（柔和多层叠化，无硬圆圈边缘）
  const lanternRings = [
    { el: scene.add.ellipse(0, 0, 64, 48, 0xffc260, 0).setDepth(34), base: 0.09 },
    { el: scene.add.ellipse(0, 0, 44, 34, 0xffd072, 0).setDepth(35), base: 0.13 },
    { el: scene.add.ellipse(0, 0, 28, 22, 0xffe292, 0).setDepth(36), base: 0.18 },
    { el: scene.add.ellipse(0, 0, 16, 14, 0xfff4bc, 0).setDepth(37), base: 0.26 },
  ]

  // 4. 萤火虫、茶杯热气、飘落树叶与轻靠像素暖心
  const fireflies = Array.from({ length: 12 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 2, 2, i % 3 === 0 ? 0xfff5be : 0xffe07d, 0).setDepth(45),
    fx: 0.1 + hash2(i, 19) * 0.8,
    fy: 0.26 + hash2(i, 37) * 0.56,
    phase: i * 1.37,
    speed: 0.001 + (i % 4) * 0.0003,
  }))
  const companionFlies = Array.from({ length: 2 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 2, 2, i === 0 ? 0xfff7c8 : 0xffe38a, 0).setDepth(46),
    phase: i * Math.PI + 0.6,
  }))
  const steams = Array.from({ length: 4 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 1, 2, 0xfdf8ec, 0).setDepth(40),
    matCup: i >= 2,
    slot: i % 2,
    offset: i * 740,
  }))
  const leaves = Array.from({ length: 7 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 3, 2, i % 3 === 0 ? 0x8cc262 : i % 3 === 1 ? 0xd5a558 : 0xa5cf68, 0).setDepth(44),
    originFrac: 0.14 + i * 0.12,
    life: i * 1250,
    maxLife: 7200 + (i % 3) * 1400,
  }))
  const burst: Array<{ rect: Phaser.GameObjects.Rectangle; vx: number; vy: number; age: number; max: number }> = []

  const heartPrimary = scene.add.graphics().setDepth(48).setAlpha(0)
  drawPixelHeart(heartPrimary, 0xf28680, 0xffd7ce, 0x5c2623)
  const heartSecondary = scene.add.graphics().setDepth(47).setAlpha(0)
  drawPixelHeart(heartSecondary, 0xffd078, 0xfff6d2, 0x6b4322)
  const leanSparkles = Array.from({ length: 3 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 2, 2, i === 1 ? 0xfff4c6 : 0xffd699, 0).setDepth(47),
    phase: i * 2.1,
  }))

  return {
    burstLeaves(originX: number, originY: number) {
      const w = isWinterSeason()
      for (let i = 0; i < 6; i++) {
        const col = w ? (i % 2 === 0 ? 0xfcfbf6 : 0xcce2f4) : (i % 2 === 0 ? 0x8bc262 : 0xdfb162)
        const rect = scene.add
          .rectangle(originX + (i - 2.5) * 9, originY - 16 - (i % 3) * 6, w ? 2 : 3, 2, col, 0.9)
          .setDepth(45)
        burst.push({ rect, vx: (i - 2.5) * 7, vy: 14 + (i % 3) * 4, age: 0, max: 1400 })
      }
    },
    burstSitPuff(originX: number, originY: number) {
      for (let i = 0; i < 4; i++) {
        const dir = i < 2 ? -1 : 1
        const rect = scene.add
          .rectangle(originX + dir * (4 + (i % 2) * 3), originY - 2, 2, 1, i % 2 === 0 ? 0xf5e5bc : 0xc7d98a, 0.85)
          .setDepth(44)
        burst.push({ rect, vx: dir * (7 + (i % 2) * 4), vy: -6 - (i % 2) * 3, age: 0, max: 520 })
      }
    },
    update({ width, height, hour, elapsed, seatedCount, leaningCount, leaning, reducedMotion }: GroveEffectsUpdate) {
      const season = getActiveSeason()
      const winter = isWinterSeason(season)
      const deltaMs = elapsed >= lastElapsed ? Math.min(80, elapsed - lastElapsed) : 16
      lastElapsed = elapsed
      if (season !== lastSeason) {
        lastSeason = season
        oakTrunk.setTexture(winter && scene.textures.exists(WINTER_SUBSCENE_KEYS.groveOakTrunk) ? WINTER_SUBSCENE_KEYS.groveOakTrunk : GROVE_ART_KEYS.trunk)
        picnicMat.setTexture(winter && scene.textures.exists(WINTER_SUBSCENE_KEYS.groveMat) ? WINTER_SUBSCENE_KEYS.groveMat : GROVE_ART_KEYS.mat)
        canopyCenter.setTexture(winter && scene.textures.exists(WINTER_SUBSCENE_KEYS.groveOakCanopy) ? WINTER_SUBSCENE_KEYS.groveOakCanopy : GROVE_ART_KEYS.canopy)
        stumpShadow.setFillStyle(winter ? 0x6486ac : 0x223d25, 0.42)
        jarShadow.setFillStyle(winter ? 0x6486ac : 0x223d25, 0.42)
        winterSnow.setVisible(winter)
      }

      const m = seasideMoodAt(hour)
      const layout = groveLayout(width, height)
      const tints = groveSpriteTints(hour)
      const dayLight = Math.max(0, 1 - m.night * 1.15)
      const nightGlow = Math.max(m.night, m.dusk * 0.65)

      // 定位并同步昼夜和谐着色
      oakTrunk.setPosition(layout.center, layout.rootY).setTint(tints.foliage)
      picnicMat.setPosition(layout.center, layout.seatY).setTint(tints.props)
      stumpShadow.setPosition(layout.stumpX, layout.stumpY + 2)
      teaStump.setPosition(layout.stumpX, layout.stumpY + 2).setDepth(14 + Math.round(layout.stumpY / 12)).setTint(tints.props)
      jarShadow.setPosition(layout.lanternX, layout.lanternY + 2)
      jarLantern.setPosition(layout.lanternX, layout.lanternY + 2).setDepth(14 + Math.round(layout.lanternY / 12)).setTint(tints.lantern)

      // 顶部俯垂古树叶冠：直接锚定在树干顶端（trunkTopY = rootY - 114），使树干顶切口与主枝 100% 藏入浓荫
      const canopySway = reducedMotion ? 0 : Math.round(Math.sin(elapsed * 0.0011) * 1)
      const trunkTopY = layout.rootY - 114
      const canopyY = Math.round(trunkTopY + 22 - 150)
      canopyCenter.setPosition(layout.center + canopySway, canopyY).setTint(tints.foliage)
      if (canopyY > 0) {
        const capCol = winter ? (tints.foliage === 0xffffff ? 0x1c3632 : 0x12222c) : (tints.foliage === 0xffffff ? 0x254632 : 0x162926)
        canopyTopCap.setSize(width, canopyY + 2).setFillStyle(capCol, 1).setVisible(true)
      } else {
        canopyTopCap.setVisible(false)
      }

      // 古树星光吊饰：筹备过渡态先挂出 2 颗柔光星，圣诞盛装期全部挂满齐亮
      const starLimit = season === 'christmas' ? starOrnaments.length : season === 'winter_prep' ? 2 : 0
      starOrnaments.forEach((st, idx) => {
        const visible = idx < starLimit
        st.img.setVisible(visible)
        if (!visible) return
        const swing = reducedMotion ? 0 : Math.round(Math.sin(elapsed * 0.0014 + st.phase) * 1)
        st.img
          .setPosition(Math.round(layout.center + st.dx + canopySway + swing), canopyY + st.dy)
          .setTint(nightGlow > 0.25 ? (season === 'christmas' ? 0xfff6d8 : 0xe9d8b4) : tints.props)
      })

      if (winter) {
        winterSnow.setBounds({ x: 0, y: 0, w: width, h: height })
        winterSnow.update(elapsed, deltaMs, reducedMotion, nightGlow, [
          { x: layout.lanternX, y: layout.lanternY - 4, r: 46 },
          { x: layout.center, y: layout.seatY - 10, r: 44 },
        ])
      }

      for (const s of spots) {
        const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.0012 + s.phase) * 2.5
        s.el.setPosition(Math.round(layout.center + width * s.fx + sway), Math.round(layout.rootY + height * s.fy))
        s.el.setFillStyle(m.dusk > 0.3 ? 0xffd088 : 0xf7eb9e, dayLight * (0.12 + 0.05 * Math.sin(elapsed * 0.001 + s.phase)))
      }

      const pulse = reducedMotion ? 0 : Math.sin(elapsed * 0.0032) * 0.025
      for (const r of lanternRings) {
        r.el.setPosition(layout.lanternX, layout.lanternY - 4).setAlpha(nightGlow * (r.base + pulse))
      }

      for (const st of steams) {
        if (reducedMotion || (st.matCup && seatedCount <= 0)) {
          st.rect.setAlpha(0)
          continue
        }
        const cycle = ((elapsed + st.offset) % 2600) / 2600
        const bx = st.matCup ? layout.center + (st.slot === 0 ? -5 : 5) : layout.stumpX + (st.slot === 0 ? -3 : 4)
        const by = st.matCup ? layout.seatY + 3 : layout.stumpY - 11
        st.rect
          .setPosition(Math.round(bx + Math.sin(cycle * Math.PI * 2 + st.slot) * 1.6), Math.round(by - cycle * 9))
          .setAlpha(Math.sin(cycle * Math.PI) * (st.matCup ? 0.52 : 0.42))
      }

      for (const f of fireflies) {
        if (nightGlow < 0.2) { f.rect.setAlpha(0); continue }
        const t = reducedMotion ? f.phase : elapsed * f.speed + f.phase
        const x = width * f.fx + Math.sin(t) * 14
        const y = height * f.fy + Math.cos(t * 1.3) * 8
        const blink = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.2))
        f.rect.setPosition(Math.round(x), Math.round(y)).setAlpha(nightGlow * blink)
      }

      for (const cf of companionFlies) {
        if (reducedMotion || nightGlow < 0.22 || seatedCount <= 0) { cf.rect.setAlpha(0); continue }
        const t = elapsed * 0.0011 + cf.phase
        const rx = leaning ? 22 : 30
        const ry = leaning ? 10 : 14
        const blink = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.8))
        cf.rect
          .setPosition(Math.round(layout.center + Math.cos(t) * rx), Math.round(layout.seatY - 14 + Math.sin(t * 1.4) * ry))
          .setAlpha(nightGlow * blink * 0.9)
      }

      for (const lf of leaves) {
        if (reducedMotion || winter) { lf.rect.setAlpha(0); continue }
        const p = ((elapsed + lf.life) % lf.maxLife) / lf.maxLife
        if (p < 0.55) {
          const t = p / 0.55
          lf.rect
            .setPosition(
              Math.round(width * lf.originFrac + t * 24 + Math.sin(t * 7.5) * 6),
              Math.round(layout.canopyBottom - 8 + t * (height - layout.canopyBottom) * 0.7),
            )
            .setAlpha(Math.sin(t * Math.PI) * (seatedCount > 0 ? 0.88 : 0.76))
        } else lf.rect.setAlpha(0)
      }

      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i]
        b.age += 16
        if (b.age >= b.max) { b.rect.destroy(); burst.splice(i, 1); continue }
        const t = b.age / b.max
        b.rect.setPosition(b.rect.x + b.vx * 0.016 + Math.sin(t * 9) * 0.35, b.rect.y + b.vy * 0.016).setAlpha(1 - t)
      }

      if (leaning && !reducedMotion) {
        const cycle = (elapsed % 3200) / 3200
        heartPrimary
          .setPosition(Math.round(layout.center + Math.sin(cycle * Math.PI * 2) * 3.5), Math.round(layout.seatY - 26 - cycle * 14))
          .setAlpha(Math.sin(cycle * Math.PI) * 0.92)
        if (leaningCount >= 2) {
          const cycle2 = ((elapsed + 1600) % 3200) / 3200
          heartSecondary
            .setPosition(Math.round(layout.center - 6 + Math.cos(cycle2 * Math.PI * 2) * 4), Math.round(layout.seatY - 24 - cycle2 * 13))
            .setAlpha(Math.sin(cycle2 * Math.PI) * 0.78)
        } else heartSecondary.setAlpha(0)
        for (const sp of leanSparkles) {
          const sc = (elapsed * 0.0005 + sp.phase) % 1
          sp.rect
            .setPosition(Math.round(layout.center + Math.cos(sp.phase + sc * 5) * 14), Math.round(layout.seatY - 18 - sc * 18))
            .setAlpha(Math.sin(sc * Math.PI) * 0.78)
        }
      } else {
        heartPrimary.setAlpha(0)
        heartSecondary.setAlpha(0)
        leanSparkles.forEach((sp) => sp.rect.setAlpha(0))
      }
    },
    destroy() {
      lastPaintByScene.delete(scene)
      oakTrunk.destroy(); picnicMat.destroy(); stumpShadow.destroy(); teaStump.destroy()
      jarShadow.destroy(); jarLantern.destroy(); canopyTopCap.destroy(); canopyCenter.destroy()
      starOrnaments.forEach((s) => s.img.destroy())
      winterSnow.destroy()
      spots.forEach((s) => s.el.destroy())
      lanternRings.forEach((r) => r.el.destroy())
      fireflies.forEach((f) => f.rect.destroy())
      companionFlies.forEach((cf) => cf.rect.destroy())
      steams.forEach((st) => st.rect.destroy())
      leaves.forEach((lf) => lf.rect.destroy())
      burst.forEach((b) => b.rect.destroy())
      heartPrimary.destroy(); heartSecondary.destroy()
      leanSparkles.forEach((sp) => sp.rect.destroy())
    },
  }
}
