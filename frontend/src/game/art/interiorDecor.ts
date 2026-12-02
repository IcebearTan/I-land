import Phaser from 'phaser'
import {
  DECOR_BY_ID,
  placementDepth,
  snap8,
  validatePlacementPos,
  type DecorId,
  type HomePlacement,
  type PendingParcelSummary,
} from '../../interior/decorCatalog'
import { defaultFixturesForScene, type DecorScene } from '../../interior/fixtureCatalog'
import { HOME_PROP_KEYS } from '../../visual/artV2'
import { eventBus } from '../EventBus'
import { DOOR_PARCEL } from './interior'

const GLOW_TEX_KEY = 'home-decor-glow-v3b'

interface RenderedDecor {
  sprite: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.GameObject
  glow?: Phaser.GameObjects.Image
}

/** 1F 客厅 & 2F 阁楼共用的自由摆放装饰、贴地/贴桌阴影、夜晚暖光晕与大件换款预览控制器。 */
export class InteriorDecorRenderer {
  private livePlacements: HomePlacement[] = []
  private liveFixtures: Record<string, string>
  private pendingParcels: PendingParcelSummary[] = []
  private rendered: RenderedDecor[] = []

  private parcelSprite?: Phaser.GameObjects.Image
  private parcelShadow?: Phaser.GameObjects.Graphics
  private parcelSparkle?: Phaser.GameObjects.Rectangle

  private decorating = false
  private inventory: Record<string, number> = {}
  private otherUsed: Record<string, number> = {}
  private draft: HomePlacement[] = []
  private draftFixtures: Record<string, string>
  private selectedIdx: number | null = null
  private placingItem: DecorId | null = null
  private placingFlipped = false
  private hint?: string

  private gridGfx?: Phaser.GameObjects.Graphics
  private ghostSprite?: Phaser.GameObjects.Image
  private ghostFrame?: Phaser.GameObjects.Graphics
  private hoverPos: { x: number; y: number } | null = null
  private lastNight = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sceneId: DecorScene = 'home',
    private readonly onApplyFixtures?: (fixtures: Record<string, string>) => void,
  ) {
    this.liveFixtures = defaultFixturesForScene(sceneId)
    this.draftFixtures = { ...this.liveFixtures }
    if (!scene.textures.exists(GLOW_TEX_KEY)) {
      const tex = scene.textures.createCanvas(GLOW_TEX_KEY, 96, 96)!
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
      const ctx = tex.getContext()
      const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46)
      g.addColorStop(0, 'rgba(255, 224, 146, 0.72)')
      g.addColorStop(0.5, 'rgba(255, 174, 86, 0.28)')
      g.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(48, 48, 46, 0, Math.PI * 2)
      ctx.fill()
      tex.refresh()
    }
  }

  get isDecorating(): boolean {
    return this.decorating
  }

  get topPendingParcel(): PendingParcelSummary | null {
    return this.pendingParcels[0] ?? null
  }

  get currentPlacements(): HomePlacement[] {
    return this.livePlacements
  }

  get currentFixtures(): Record<string, string> {
    return { ...this.liveFixtures }
  }

  setSnapshotData(
    placements: HomePlacement[] | undefined,
    pending?: PendingParcelSummary[] | undefined,
    fixtures?: Record<string, string> | undefined,
  ): void {
    if (placements) {
      this.livePlacements = placements.map((p) => ({ ...p }))
      if (!this.decorating) this.rebuildDecor(this.livePlacements)
    }
    if (fixtures) {
      this.liveFixtures = { ...defaultFixturesForScene(this.sceneId), ...fixtures }
      if (!this.decorating) this.onApplyFixtures?.(this.liveFixtures)
    }
    if (pending && this.sceneId === 'home') {
      this.pendingParcels = pending.map((p) => ({ ...p }))
      this.rebuildParcel()
    }
  }

  startDecorate(
    inventory: Record<string, number>,
    placements: HomePlacement[],
    initialItem?: DecorId | null,
    fixtures?: Record<string, string>,
    otherUsed?: Record<string, number>,
  ): void {
    this.decorating = true
    this.inventory = { ...inventory }
    this.otherUsed = { ...(otherUsed ?? {}) }
    this.draft = (placements.length ? placements : this.livePlacements).map((p) => ({ ...p }))
    this.draftFixtures = { ...this.liveFixtures, ...(fixtures ?? {}) }
    this.onApplyFixtures?.(this.draftFixtures)
    this.selectedIdx = null
    this.placingItem = initialItem ?? null
    this.placingFlipped = false
    const roomLabel = this.sceneId === 'study' ? '阁楼书桌或两侧区域' : '客厅木地板或后墙'
    this.hint = this.placingItem
      ? `移动鼠标选位置，点击${roomLabel}摆放`
      : `选择下方摆件放入${roomLabel}，或切换到「换家具」一键换款`
    this.ensureOverlay()
    this.rebuildDecor(this.draft)
    this.emitDecorateState()
  }

  stopDecorate(applied?: HomePlacement[], appliedFixtures?: Record<string, string>): void {
    if (applied) this.livePlacements = applied.map((p) => ({ ...p }))
    if (appliedFixtures) this.liveFixtures = { ...defaultFixturesForScene(this.sceneId), ...appliedFixtures }
    this.decorating = false
    this.selectedIdx = null
    this.placingItem = null
    this.hoverPos = null
    this.hint = undefined
    this.gridGfx?.setVisible(false)
    this.ghostSprite?.setVisible(false)
    this.ghostFrame?.clear().setVisible(false)
    this.onApplyFixtures?.(this.liveFixtures)
    this.rebuildDecor(this.livePlacements)
    this.emitDecorateState()
  }

  handleCommand(
    cmd:
      | { action: 'select-item'; itemId: DecorId | null }
      | { action: 'set-fixture'; slot: string; styleId: string }
      | { action: 'flip' }
      | { action: 'remove-selected' }
      | { action: 'cancel' }
      | { action: 'saved'; placements: HomePlacement[]; fixtures?: Record<string, string> },
  ): void {
    if (!this.decorating) return
    if (cmd.action === 'cancel') {
      this.stopDecorate()
      return
    }
    if (cmd.action === 'saved') {
      this.stopDecorate(cmd.placements, cmd.fixtures)
      return
    }
    if (cmd.action === 'set-fixture') {
      this.draftFixtures = { ...this.draftFixtures, [cmd.slot]: cmd.styleId }
      this.onApplyFixtures?.(this.draftFixtures)
      this.hint = '已实时预览新款式，点击右侧「保存」即可同步生效'
      this.emitDecorateState()
      return
    }
    if (cmd.action === 'select-item') {
      this.selectedIdx = null
      this.placingItem = cmd.itemId
      this.placingFlipped = false
      const roomLabel = this.sceneId === 'study' ? '阁楼' : '客厅'
      this.hint = cmd.itemId
        ? `已选中「${DECOR_BY_ID[cmd.itemId]?.name ?? ''}」，点击${roomLabel}摆放`
        : `轻点${roomLabel}已有装饰可移动或收回`
      this.updateGhost()
      this.emitDecorateState()
      return
    }
    if (cmd.action === 'flip') {
      if (this.placingItem) {
        this.placingFlipped = !this.placingFlipped
        this.updateGhost()
      } else if (this.selectedIdx !== null && this.draft[this.selectedIdx]) {
        this.draft[this.selectedIdx].flipped = !this.draft[this.selectedIdx].flipped
        this.rebuildDecor(this.draft)
      }
      this.emitDecorateState()
      return
    }
    if (cmd.action === 'remove-selected' && this.selectedIdx !== null) {
      this.draft.splice(this.selectedIdx, 1)
      this.selectedIdx = null
      this.hint = '已收回共享仓库'
      this.rebuildDecor(this.draft)
      this.emitDecorateState()
    }
  }

  onPointerMove(worldX: number, worldY: number): void {
    if (!this.decorating) return
    this.hoverPos = { x: worldX, y: worldY }
    this.updateGhost()
  }

  onPointerDown(worldX: number, worldY: number): boolean {
    if (!this.decorating) return false
    if (this.placingItem) {
      const spec = DECOR_BY_ID[this.placingItem]
      if (!spec) return true
      const remaining = this.remainingCount(this.placingItem)
      if (remaining <= 0) {
        this.hint = `「${spec.name}」库存已全部摆出啦`
        this.placingItem = null
        this.updateGhost()
        this.emitDecorateState()
        return true
      }
      const pos = this.snapPlacementCoords(spec, worldX, worldY)
      const check = validatePlacementPos(spec, pos.x, pos.y, this.sceneId)
      if (!check.ok) {
        this.hint = check.reason
        this.emitDecorateState()
        return true
      }
      this.draft.push({ scene: this.sceneId, item_id: this.placingItem, x: pos.x, y: pos.y, flipped: this.placingFlipped })
      this.selectedIdx = this.draft.length - 1
      if (this.remainingCount(this.placingItem) <= 0) {
        this.placingItem = null
      }
      this.hint = `已摆好「${spec.name}」，可继续调整或点击保存`
      this.rebuildDecor(this.draft)
      this.updateGhost()
      this.emitDecorateState()
      return true
    }

    // 没拿着新物品时：点中客厅已有装饰可选中/拿起重摆
    const hitIdx = this.hitDraft(worldX, worldY)
    if (hitIdx !== null) {
      if (this.selectedIdx === hitIdx) {
        // 再次点击已选中的物品 → 拿起重摆
        const picked = this.draft.splice(hitIdx, 1)[0]
        this.selectedIdx = null
        this.placingItem = picked.item_id
        this.placingFlipped = picked.flipped
        this.hint = `正在移动「${DECOR_BY_ID[picked.item_id]?.name ?? ''}」，点击新位置放下`
        this.rebuildDecor(this.draft)
        this.hoverPos = { x: worldX, y: worldY }
        this.updateGhost()
      } else {
        this.selectedIdx = hitIdx
        const spec = DECOR_BY_ID[this.draft[hitIdx].item_id]
        this.hint = `已选中「${spec?.name ?? ''}」：再点一次移动，或点击下方翻转/收回`
        this.rebuildDecor(this.draft)
      }
      this.emitDecorateState()
      return true
    }
    this.selectedIdx = null
    this.rebuildDecor(this.draft)
    this.emitDecorateState()
    return true
  }

  updateLighting(night: number, elapsed: number, reducedMotion: boolean): void {
    this.lastNight = night
    const pulse = reducedMotion ? 1 : 0.92 + Math.sin(elapsed * 0.0032) * 0.08
    const glowAlpha = (0.14 + night * 0.56) * pulse
    for (const item of this.rendered) {
      if (item.glow) item.glow.setAlpha(glowAlpha)
    }
    if (this.parcelSparkle && this.parcelSparkle.visible) {
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 0.005) * 1.6
      this.parcelSparkle.setPosition(DOOR_PARCEL.x + 10, DOOR_PARCEL.y - 4 + bob)
      this.parcelSparkle.setAlpha(reducedMotion ? 0.9 : 0.45 + 0.5 * Math.abs(Math.sin(elapsed * 0.004)))
    }
  }

  destroy(): void {
    this.clearDecor()
    this.parcelSprite?.destroy()
    this.parcelShadow?.destroy()
    this.parcelSparkle?.destroy()
    this.gridGfx?.destroy()
    this.ghostSprite?.destroy()
    this.ghostFrame?.destroy()
  }

  private snapPlacementCoords(spec: (typeof DECOR_BY_ID)[DecorId], worldX: number, worldY: number): { x: number; y: number } {
    const x = snap8(worldX - spec.w / 2)
    if (this.sceneId === 'study' && spec.surface === 'desk') {
      // 桌面摆件自动贴齐双人书桌台面（底部落于 y=166），只需水平对准即可
      return { x, y: 166 - spec.h }
    }
    return { x, y: snap8(worldY - spec.h / 2) }
  }

  private remainingCount(itemId: DecorId): number {
    const owned = this.inventory[itemId] ?? 0
    const usedHere = this.draft.filter((d) => d.item_id === itemId).length
    const usedElsewhere = this.otherUsed[itemId] ?? 0
    return Math.max(0, owned - usedHere - usedElsewhere)
  }

  private hitDraft(wx: number, wy: number): number | null {
    for (let i = this.draft.length - 1; i >= 0; i--) {
      const p = this.draft[i]
      const spec = DECOR_BY_ID[p.item_id]
      if (!spec) continue
      if (wx >= p.x && wx <= p.x + spec.w && wy >= p.y && wy <= p.y + spec.h) return i
    }
    return null
  }

  private clearDecor(): void {
    for (const r of this.rendered) {
      r.sprite.destroy()
      r.shadow.destroy()
      r.glow?.destroy()
    }
    this.rendered = []
  }

  private rebuildDecor(list: HomePlacement[]): void {
    this.clearDecor()
    const glowDepth = this.sceneId === 'study' ? 27.5 : 421
    list.forEach((p, idx) => {
      const spec = DECOR_BY_ID[p.item_id]
      if (!spec) return
      const depth = placementDepth(spec, p.x, p.y, this.sceneId)

      // 1. 专属贴地 / 贴桌 / 贴墙阴影渲染（杜绝浮空感）
      let shadow: Phaser.GameObjects.GameObject
      const sh = spec.shadow
      const shadowDepth =
        spec.surface === 'desk'
          ? 7.1
          : spec.surface === 'rug'
            ? this.sceneId === 'study'
              ? 1.4
              : 4.4
            : 1.6
      if (sh.kind === 'wall') {
        shadow = this.scene.add
          .image(p.x + sh.ox, p.y + sh.oy, spec.textureKey)
          .setOrigin(0)
          .setFlipX(p.flipped)
          .setTintFill(0x3b2117)
          .setAlpha(sh.alpha)
          .setDepth(depth - 0.1)
      } else if (sh.kind === 'rect') {
        const g = this.scene.add.graphics().setDepth(shadowDepth)
        g.fillStyle(0x3b2117, sh.alpha).fillRoundedRect(p.x + sh.ox, p.y + sh.oy, sh.w, sh.h, 2)
        shadow = g
      } else {
        shadow = this.scene.add
          .ellipse(p.x + sh.ox + sh.w / 2, p.y + sh.oy + sh.h / 2, sh.w, sh.h, 0x3b2117, sh.alpha)
          .setDepth(shadowDepth)
      }

      // 2. 1:1 像素整数精灵本体
      const sprite = this.scene.add
        .image(p.x, p.y, spec.textureKey)
        .setOrigin(0)
        .setFlipX(p.flipped)
        .setDepth(depth)
      if (this.decorating && this.selectedIdx === idx) {
        sprite.setTint(0xfff3c8)
      }

      // 3. 发光装饰暖夜柔光晕（WebGL ADD 层）
      let glow: Phaser.GameObjects.Image | undefined
      if (spec.glow) {
        const gx = p.x + (p.flipped ? spec.w - spec.glow.ox : spec.glow.ox)
        const gy = p.y + spec.glow.oy
        glow = this.scene.add
          .image(gx, gy, GLOW_TEX_KEY)
          .setOrigin(0.5)
          .setDisplaySize(spec.glow.radius * 2, spec.glow.radius * 2)
          .setDepth(glowDepth)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.14 + this.lastNight * 0.56)
      }
      this.rendered.push({ sprite, shadow, glow })
    })
  }

  private rebuildParcel(): void {
    this.parcelSprite?.destroy()
    this.parcelShadow?.destroy()
    this.parcelSparkle?.destroy()
    this.parcelSprite = undefined
    this.parcelShadow = undefined
    this.parcelSparkle = undefined
    const top = this.pendingParcels[0]
    if (!top) return
    const key = top.box_style === 'pine_gold' ? HOME_PROP_KEYS.parcelPineGold : HOME_PROP_KEYS.parcelKraftRed
    const w = top.box_style === 'pine_gold' ? 22 : 20
    const h = top.box_style === 'pine_gold' ? 20 : 18
    this.parcelShadow = this.scene.add.graphics().setDepth(1.6)
    this.parcelShadow.fillStyle(0x3b2117, 0.28).fillRoundedRect(DOOR_PARCEL.x + 2, DOOR_PARCEL.y + h - 4, w - 3, 5, 2)
    this.parcelSprite = this.scene.add.image(DOOR_PARCEL.x, DOOR_PARCEL.y, key).setOrigin(0).setDepth(DOOR_PARCEL.y + h)
    this.parcelSparkle = this.scene.add
      .rectangle(DOOR_PARCEL.x + 10, DOOR_PARCEL.y - 4, 3, 3, 0xfff2b8, 0.9)
      .setDepth(320)
  }

  private ensureOverlay(): void {
    if (!this.gridGfx) {
      this.gridGfx = this.scene.add.graphics().setDepth(440)
      this.gridGfx.fillStyle(0xfdf6e9, 0.24)
      if (this.sceneId === 'study') {
        // 阁楼两侧与地板 8px 点阵 + 书桌桌面可装饰高亮框 + 右侧墙面提示框
        for (let x = 16; x <= 304; x += 8) {
          for (let y = 184; y <= 248; y += 8) {
            this.gridGfx.fillRect(x, y, 1, 1)
          }
        }
        this.gridGfx.lineStyle(1, 0x8fc364, 0.55)
        this.gridGfx.strokeRect(76, 154, 168, 18)
        this.gridGfx.strokeRect(240, 112, 68, 64)
        this.gridGfx.fillStyle(0xc9624f, 0.14)
        this.gridGfx.fillRect(260, 222, 48, 32)
      } else {
        for (let x = 24; x <= 296; x += 8) {
          for (let y = 24; y <= 220; y += 8) {
            this.gridGfx.fillRect(x, y, 1, 1)
          }
        }
        // 柔和标出关键通道区域提示（大门、沙发、木梯口）
        this.gridGfx.fillStyle(0xc9624f, 0.14)
        this.gridGfx.fillRect(246, 192, 52, 36)
        this.gridGfx.fillRect(110, 104, 26, 28)
      }
    }
    this.gridGfx.setVisible(true)
    if (!this.ghostFrame) {
      this.ghostFrame = this.scene.add.graphics().setDepth(446)
    }
  }

  private updateGhost(): void {
    if (!this.decorating || !this.placingItem || !this.hoverPos) {
      this.ghostSprite?.setVisible(false)
      this.ghostFrame?.clear().setVisible(false)
      return
    }
    const spec = DECOR_BY_ID[this.placingItem]
    if (!spec) return
    const { x, y } = this.snapPlacementCoords(spec, this.hoverPos.x, this.hoverPos.y)
    const check = validatePlacementPos(spec, x, y, this.sceneId)
    if (!this.ghostSprite) {
      this.ghostSprite = this.scene.add.image(x, y, spec.textureKey).setOrigin(0).setDepth(445)
    }
    this.ghostSprite
      .setTexture(spec.textureKey)
      .setPosition(x, y)
      .setFlipX(this.placingFlipped)
      .setAlpha(check.ok ? 0.85 : 0.5)
      .setTint(check.ok ? 0xffffff : 0xff9a8a)
      .setVisible(true)
    this.ghostFrame!
      .clear()
      .setVisible(true)
      .lineStyle(1, check.ok ? 0x8fc364 : 0xda5a4c, 0.95)
      .strokeRect(x - 1, y - 1, spec.w + 2, spec.h + 2)
  }

  private emitDecorateState(): void {
    eventBus.emit('INTERIOR_DECORATE_STATE', {
      active: this.decorating,
      scene: this.sceneId,
      inventory: { ...this.inventory },
      otherUsed: { ...this.otherUsed },
      draft: this.draft.map((d) => ({ ...d })),
      fixtures: { ...this.draftFixtures },
      selectedIdx: this.selectedIdx,
      placingItem: this.placingItem,
      placingFlipped: this.placingFlipped,
      hint: this.hint,
    })
  }
}
