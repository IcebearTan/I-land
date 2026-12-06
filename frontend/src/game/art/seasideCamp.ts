import Phaser from 'phaser'
import { LOGIN_ART_KEYS, SEASIDE_ART_KEYS, WINTER_SUBSCENE_KEYS } from '../../visual/artV2'
import { getActiveSeason, isWinterSeason } from '../../visual/season'
import { HEADLAND_CANVAS_H, HEADLAND_OFFSET_Y, paintSeasideHeadlands } from './seasideBackdrop'
import { celestialAt, mixHex, seasideMoodAt, toHex, type SeasideMood } from './seasidePalette'

const HEADLANDS_KEY = 'seaside-headlands-v1'
const HEADLANDS_MAX_W = 640

export interface SeasideCampLayout {
  horizon: number
  shore: number
  seatY: number
  center: number
  seats: readonly [number, number]
}

export interface CampLightAnchors {
  lanternX: number
  lanternY: number
  leftPostX: number
  rightPostX: number
  postTopY: number
  bulbs: ReadonlyArray<readonly [number, number]>
  cups: ReadonlyArray<readonly [number, number]>
}

/** 计算露台马灯、双木桩暖光串灯与成对热茶杯的统一坐标，供 16-bit 精灵、蒸汽与 GPU 光影共用。 */
export function seasideCampAnchors(layout: SeasideCampLayout): CampLightAnchors {
  const { center, seatY } = layout
  const leftPostX = center - 58
  const rightPostX = center + 58
  const postTopY = seatY - 31
  const bulbs: Array<readonly [number, number]> = []
  const count = 7
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const bx = Math.round(leftPostX + (rightPostX - leftPostX) * t)
    const sag = Math.round(Math.sin(t * Math.PI) * 5)
    const by = postTopY + 3 + sag
    bulbs.push([bx, by])
  }
  return {
    lanternX: center - 47,
    lanternY: seatY + 2,
    leftPostX,
    rightPostX,
    postTopY,
    bulbs,
    cups: [
      [center + 33, seatY - 5],
      [center + 39, seatY - 4],
    ],
  }
}

function campSpriteTint(m: SeasideMood): number {
  const r = Math.round(255 - m.night * 74 - m.dusk * 4)
  const g = Math.round(255 - m.night * 70 - m.dusk * 30)
  const b = Math.round(255 - m.night * 44 - m.dusk * 54)
  return (Phaser.Math.Clamp(r, 150, 255) << 16) | (Phaser.Math.Clamp(g, 150, 255) << 8) | Phaser.Math.Clamp(b, 170, 255)
}

function hexInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16)
}

/**
 * 16-bit PNG 看海营地与天体前景精灵层：
 * 承载 12 张全新索引 PNG（雕花露台毯垫、双漂流木柱、日/夜黄铜马灯、热茶杯、藤编野餐篮、
 * 礁岸海星/扇贝/卵石、大小双款滨海芦苇、玉白满月）+ 登录页同源 16-bit 太阳，
 * 全部按 1:1 整数像素渲染，零焊死沙草，自动随视口缩放与昼夜色温平滑着色。
 */
export class SeasideCampLayer {
  private readonly enabled: boolean
  private readonly celestial?: Phaser.GameObjects.Image
  private readonly headlands?: Phaser.GameObjects.Image
  private readonly headlandsTex?: Phaser.Textures.CanvasTexture
  private readonly deck?: Phaser.GameObjects.Image
  private readonly postLeft?: Phaser.GameObjects.Image
  private readonly postRight?: Phaser.GameObjects.Image
  private readonly lantern?: Phaser.GameObjects.Image
  private readonly cups?: Phaser.GameObjects.Image
  private readonly basket?: Phaser.GameObjects.Image
  private readonly starfish?: Phaser.GameObjects.Image
  private readonly shells: Phaser.GameObjects.Image[] = []
  private readonly pebble?: Phaser.GameObjects.Image
  private readonly reeds: Phaser.GameObjects.Image[] = []
  private readonly stringGfx?: Phaser.GameObjects.Graphics
  private readonly sceneRef: Phaser.Scene
  private lastCordKey = ''
  private lastHeadlandKey = ''

  constructor(scene: Phaser.Scene) {
    this.sceneRef = scene
    this.enabled = Boolean(
      scene.textures &&
        typeof scene.textures.exists === 'function' &&
        scene.textures.exists(SEASIDE_ART_KEYS.deck) &&
        scene.add &&
        typeof scene.add.image === 'function',
    )
    if (!this.enabled) return

    this.celestial = scene.add.image(0, 0, LOGIN_ART_KEYS.sun).setOrigin(0.5).setDepth(1.4)

    if (typeof scene.textures.createCanvas === 'function') {
      const tex = scene.textures.exists(HEADLANDS_KEY)
        ? (scene.textures.get(HEADLANDS_KEY) as Phaser.Textures.CanvasTexture)
        : scene.textures.createCanvas(HEADLANDS_KEY, HEADLANDS_MAX_W, HEADLAND_CANVAS_H)
      if (tex) {
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST)
        this.headlandsTex = tex
        this.headlands = scene.add.image(0, 0, HEADLANDS_KEY).setOrigin(0, 0).setDepth(1.8)
      }
    }
    this.starfish = scene.add.image(0, 0, SEASIDE_ART_KEYS.starfish).setOrigin(0.5).setDepth(7)
    this.shells = [
      scene.add.image(0, 0, SEASIDE_ART_KEYS.shell).setOrigin(0.5).setDepth(7),
      scene.add.image(0, 0, SEASIDE_ART_KEYS.shell).setOrigin(0.5).setDepth(7),
    ]
    this.pebble = scene.add.image(0, 0, SEASIDE_ART_KEYS.pebble).setOrigin(0.5).setDepth(7)

    this.deck = scene.add.image(0, 0, SEASIDE_ART_KEYS.deck).setOrigin(0.5, 16 / 32).setDepth(8)
    this.postLeft = scene.add.image(0, 0, SEASIDE_ART_KEYS.post).setOrigin(0.5, 40 / 42).setDepth(8.4)
    this.postRight = scene.add.image(0, 0, SEASIDE_ART_KEYS.post).setOrigin(0.5, 40 / 42).setFlipX(true).setDepth(8.4)
    this.stringGfx = scene.add.graphics().setDepth(8.5)

    this.lantern = scene.add.image(0, 0, SEASIDE_ART_KEYS.lanternDay).setOrigin(0.5, 20 / 22).setDepth(8.6)
    this.cups = scene.add.image(0, 0, SEASIDE_ART_KEYS.cups).setOrigin(0.5, 9 / 11).setDepth(8.6)
    this.basket = scene.add.image(0, 0, SEASIDE_ART_KEYS.basket).setOrigin(0.5, 16 / 18).setDepth(8.8)

    this.reeds = [
      scene.add.image(0, 0, SEASIDE_ART_KEYS.reed).setOrigin(0, 1).setDepth(16),
      scene.add.image(0, 0, SEASIDE_ART_KEYS.reedSmall).setOrigin(0, 1).setDepth(16),
      scene.add.image(0, 0, SEASIDE_ART_KEYS.reed).setOrigin(1, 1).setFlipX(true).setDepth(16),
      scene.add.image(0, 0, SEASIDE_ART_KEYS.reedSmall).setOrigin(1, 1).setFlipX(true).setDepth(16),
    ]
  }

  update(width: number, height: number, layout: SeasideCampLayout, hour: number, lighthouseHex = '#ffd98a'): void {
    if (!this.enabled) return
    const m = seasideMoodAt(hour)
    const anchors = seasideCampAnchors(layout)
    const tint = campSpriteTint(m)
    const lit = m.night > 0.10 || m.dusk > 0.28
    const { center, seatY } = layout

    // 1. Celestial 16-bit Sun / Moon PNG — strictly clipped at waterline y = layout.horizon
    const body = celestialAt(width, layout.horizon, hour)
    if (this.celestial) {
      const texKey = body.isSun ? LOGIN_ART_KEYS.sun : SEASIDE_ART_KEYS.moon
      this.celestial.setTexture(texKey)
      const texW = this.celestial.width || (body.isSun ? 32 : 18)
      const texH = this.celestial.height || (body.isSun ? 32 : 18)
      const drawY = Math.round(body.y)
      const topY = drawY - texH / 2
      const clipH = Math.max(0, Math.min(texH, Math.round(layout.horizon - topY)))
      if (body.visible && clipH > 0) {
        const atmoHex = body.isSun
          ? mixHex('#ffffff', '#ffb872', body.horizonGlow * 0.78)
          : mixHex('#ffffff', '#ffe8c8', body.horizonGlow * 0.36)
        const edgeFade = body.visibleRatio < 0.22 ? 0.55 + (body.visibleRatio / 0.22) * 0.45 : 1
        this.celestial
          .setVisible(true)
          .setPosition(body.x, drawY)
          .setCrop(0, 0, texW, clipH)
          .setTint(hexInt(atmoHex))
          .setAlpha(edgeFade)
      } else {
        this.celestial.setVisible(false)
      }
    }

    // 1b. Distant headlands & lighthouse occluder (depth 1.8, cleanly in front of sun/moon)
    if (this.headlands && this.headlandsTex) {
      const clampedW = Math.min(HEADLANDS_MAX_W, Math.max(1, width))
      const headlandKey = [
        getActiveSeason(),
        clampedW,
        layout.horizon,
        Math.round(hour * 96),
        lighthouseHex,
      ].join(':')
      this.headlands
        .setPosition(0, layout.horizon - HEADLAND_OFFSET_Y)
        .setCrop(0, 0, clampedW, HEADLAND_CANVAS_H)
      if (headlandKey !== this.lastHeadlandKey) {
        this.lastHeadlandKey = headlandKey
        const hCtx = this.headlandsTex.getContext()
        hCtx.clearRect(0, 0, HEADLANDS_MAX_W, HEADLAND_CANVAS_H)
        paintSeasideHeadlands(hCtx, clampedW, HEADLAND_OFFSET_Y, m, lighthouseHex, body)
        this.headlandsTex.refresh()
      }
    }

    // 2. Viewing deck, driftwood lamp posts, brass lantern, twin cups & picnic basket
    const winter = isWinterSeason()
    const deckKey = winter && this.sceneRef.textures.exists(WINTER_SUBSCENE_KEYS.seasideDeck)
      ? WINTER_SUBSCENE_KEYS.seasideDeck
      : SEASIDE_ART_KEYS.deck
    const reedKey = winter && this.sceneRef.textures.exists(WINTER_SUBSCENE_KEYS.seasideReed)
      ? WINTER_SUBSCENE_KEYS.seasideReed
      : SEASIDE_ART_KEYS.reed
    const reedSmallKey = winter && this.sceneRef.textures.exists(WINTER_SUBSCENE_KEYS.seasideReedSmall)
      ? WINTER_SUBSCENE_KEYS.seasideReedSmall
      : SEASIDE_ART_KEYS.reedSmall

    this.deck?.setTexture(deckKey).setPosition(center, seatY + 4).setTint(tint)
    this.postLeft?.setPosition(anchors.leftPostX, anchors.lanternY + 6).setTint(tint)
    this.postRight?.setPosition(anchors.rightPostX, anchors.lanternY + 6).setTint(tint)
    this.lantern
      ?.setTexture(lit ? SEASIDE_ART_KEYS.lanternLit : SEASIDE_ART_KEYS.lanternDay)
      .setPosition(anchors.lanternX, anchors.lanternY + 2)
      .setTint(lit ? 0xffffff : tint)
    this.cups?.setPosition(center + 37, seatY + 2).setTint(tint)
    this.basket?.setPosition(center + 47, seatY + 8).setTint(tint)

    // 3. Beach starfish, shells & smooth granite pebble
    this.starfish?.setPosition(center - 74, seatY + 18).setTint(tint)
    this.shells[0]?.setPosition(center - 44, seatY + 28).setTint(tint)
    this.shells[1]?.setPosition(center + 22, seatY + 42).setTint(tint)
    this.pebble?.setPosition(center + 76, seatY + 24).setTint(tint)

    // 4. Asymmetric foreground dune reeds framing bottom-left & bottom-right
    this.reeds[0]?.setTexture(reedKey).setPosition(4, height - 4).setTint(tint)
    this.reeds[1]?.setTexture(reedSmallKey).setPosition(36, height - 2).setTint(tint)
    this.reeds[2]?.setTexture(reedKey).setPosition(width - 4, height - 4).setTint(tint)
    this.reeds[3]?.setTexture(reedSmallKey).setPosition(width - 36, height - 2).setTint(tint)

    // 5. Overhead fairy-light cord & 7 glass bulbs (redraw only on resize or lit toggle)
    const cordKey = `${anchors.leftPostX}:${anchors.rightPostX}:${anchors.postTopY}:${lit ? 1 : 0}:${Math.round(m.night * 8)}`
    if (this.stringGfx && cordKey !== this.lastCordKey) {
      this.lastCordKey = cordKey
      this.stringGfx.clear()
      const cordHex = mixHex('#3b2117', toHex(m.shade), m.night * 0.25)
      this.stringGfx.fillStyle(hexInt(cordHex), 1)
      const span = anchors.rightPostX - anchors.leftPostX
      for (let dx = 3; dx < span - 2; dx++) {
        const t = dx / span
        const y = anchors.postTopY + 3 + Math.round(Math.sin(t * Math.PI) * 5)
        this.stringGfx.fillRect(anchors.leftPostX + dx, y, 1, 1)
      }
      const bulbRim = lit ? 0xffcb74 : hexInt(mixHex('#c4b292', toHex(m.shade), 0.35))
      const bulbCore = lit ? 0xfff5cf : 0xefe6d2
      for (const [bx, by] of anchors.bulbs) {
        this.stringGfx.fillStyle(hexInt(cordHex), 1)
        this.stringGfx.fillRect(bx, by, 1, 1)
        this.stringGfx.fillStyle(bulbRim, 1)
        this.stringGfx.fillRect(bx - 1, by + 1, 3, 2)
        this.stringGfx.fillStyle(bulbCore, 1)
        this.stringGfx.fillRect(bx, by + 1, 1, 2)
      }
    }
  }

  destroy(): void {
    this.celestial?.destroy()
    this.headlands?.destroy()
    this.deck?.destroy()
    this.postLeft?.destroy()
    this.postRight?.destroy()
    this.lantern?.destroy()
    this.cups?.destroy()
    this.basket?.destroy()
    this.starfish?.destroy()
    for (const s of this.shells) s.destroy()
    this.pebble?.destroy()
    for (const r of this.reeds) r.destroy()
    this.stringGfx?.destroy()
  }
}
