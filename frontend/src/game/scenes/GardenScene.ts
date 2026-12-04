import Phaser from 'phaser'
import { nightWeight } from '../../audio/types'
import { homeRoute, homeWalkable, type Point } from '../../interior/navigation'
import { CHARACTER_ORIGIN, GARDEN_FLOWERS_ATLAS, actorFrame, characterAtlasKey, type Facing } from '../../visual/artV2'
import { isWinterSeason, onSeasonChange } from '../../visual/season'
import { PIXEL_FONT_FAMILY, SCREEN_BODY_PX, screenTextScale } from '../../visual/screenText'
import type { FlowerId, GardenPlotState, GardenState } from '../../garden/types'
import { eventBus, type IslandIdentity, type Phase, type SceneState } from '../EventBus'
import {
  GARDEN_BEDS,
  GARDEN_BG_KEY,
  GARDEN_BLEED_TOP,
  GARDEN_BLEED_X,
  GARDEN_H,
  GARDEN_PROPS,
  GARDEN_W,
  paintGardenBackdrop,
} from '../art/gardenArt'
import { GARDEN_WET_SOIL_KEY, ensureGardenSoilTextures } from '../art/gardenBeds'
import { FLOWER_SWATCH, flowerAtlasKey, flowerFrameName, vaseFlowerFrameName } from '../art/gardenFlowers'
import { mountGardenProps } from '../art/gardenProps'
import {
  GARDEN_GEOMETRY,
  bedStandCandidates,
  findNearbyGardenInteraction,
  hitGardenObject,
  nearestGardenStand,
  type GardenInteraction,
} from '../art/gardenNavigation'
import { seasideMoodAt, toHex } from '../art/seasidePalette'
import { GardenLighting } from '../art/gardenLighting'
import { GardenAmbience } from '../art/gardenAmbience'
import { FreeRoamRoomClient } from '../rooms/FreeRoamRoomClient'
import { RemoteActorLayer } from '../rooms/RemoteActorLayer'

const PHASE_OVERRIDE = new URLSearchParams(window.location.search).get('phase')
const WALK_SPEED = 78
const inUI = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  Boolean(target.closest('button, input, textarea, select, a, [contenteditable="true"], [role="button"]'))

function gardenHourNow(): number {
  if (PHASE_OVERRIDE === 'dawn') return 6.4
  if (PHASE_OVERRIDE === 'day') return 12.2
  if (PHASE_OVERRIDE === 'dusk') return 17.7
  if (PHASE_OVERRIDE === 'night') return 21.5
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
}

function phaseFromHour(h: number): Phase {
  if (h < 5.5 || h >= 20) return 'night'
  if (h < 8) return 'dawn'
  if (h < 16.5) return 'day'
  return 'dusk'
}

function facingToward(from: Point, to: Point, fallback: Facing): Facing {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.hypot(dx, dy) < 1) return fallback
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}

interface BedVisual {
  wetOverlay: Phaser.GameObjects.Image
  flower: Phaser.GameObjects.Image
  notePin: Phaser.GameObjects.Graphics
  bloomTag: Phaser.GameObjects.Rectangle
  coDot: Phaser.GameObjects.Rectangle
}

/** 《海风花圃》16-bit 独立全景箱庭子场景（自由漫步 + 近身交互 + 2x3 有机壤土花床 + 60FPS 光影动效）。 */
export class GardenScene extends Phaser.Scene {
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private gardenState: GardenState | null = null
  private selectedSlot: number | null = null
  private beds: BedVisual[] = []
  private selector!: Phaser.GameObjects.Graphics
  private destination!: Phaser.GameObjects.Graphics
  private prompt!: Phaser.GameObjects.Container
  private promptBg!: Phaser.GameObjects.Graphics
  private promptText!: Phaser.GameObjects.Text
  private vaseFlower!: Phaser.GameObjects.Image
  private basketRibbon!: Phaser.GameObjects.Image
  private basketRibbonBaseY = GARDEN_PROPS.bouquetBasket.y - 13
  private actor!: Phaser.GameObjects.Image
  private actorShadow!: Phaser.GameObjects.Ellipse
  private actorPos: Point = { ...GARDEN_PROPS.playerIdle }
  private keys!: Record<string, Phaser.Input.Keyboard.Key>
  private moveInput = { x: 0, y: 0 }
  private path: Point[] = []
  private arrivalAction?: () => void
  private actorFacing: Facing = 'up'
  private walkClock = 0
  private tendBounce = 0
  private nearby: GardenInteraction | null = null
  private lastPromptLabel: string | null = null
  private uiBusy = false
  private panelOpen = false
  private leaving = false
  private lighting!: GardenLighting
  private ambience!: GardenAmbience
  private lastBgBucket = -1
  private elapsed = 0
  private audioTimer = 0
  private disposed = false
  private room?: FreeRoamRoomClient
  private remoteActors?: RemoteActorLayer
  private lastGardenRev = -1
  private lifetime = 0
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor() { super('Garden') }

  init(identity?: IslandIdentity): void {
    this.lifetime++
    this.identity = identity ? { ...identity } : { character: 'bear', display: '小熊' }
    this.selectedSlot = null
    this.actorPos = { ...GARDEN_PROPS.playerIdle }
    this.moveInput = { x: 0, y: 0 }
    this.path = []
    this.arrivalAction = undefined
    this.actorFacing = 'up'
    this.walkClock = 0
    this.tendBounce = 0
    this.nearby = null
    this.lastPromptLabel = null
    this.uiBusy = false
    this.panelOpen = false
    this.leaving = false
    this.lastBgBucket = -1
    this.elapsed = 0
    this.audioTimer = 0
    this.disposed = false
  }

  create(): void {
    ensureGardenSoilTextures(this)
    const hour = gardenHourNow()
    paintGardenBackdrop(this, hour)
    this.cameras.main.setBackgroundColor(toHex(seasideMoodAt(hour).skyTop))
    this.lastBgBucket = Math.floor(hour * 6)

    this.add.image(-GARDEN_BLEED_X, -GARDEN_BLEED_TOP, GARDEN_BG_KEY).setOrigin(0).setDepth(0)
    const mountedProps = mountGardenProps(this)
    this.basketRibbon = mountedProps.basketRibbon
    this.basketRibbonBaseY = this.basketRibbon.y

    this.beds = GARDEN_BEDS.map((bed) => {
      const wetOverlay = this.add
        .image(bed.x - 18, bed.y - 13, GARDEN_WET_SOIL_KEY)
        .setOrigin(0, 0)
        .setDepth(4)
        .setVisible(false)
      const flower = this.add
        .image(bed.x, bed.y + 7, GARDEN_FLOWERS_ATLAS, flowerFrameName('sunflower', 'seed'))
        .setOrigin(0.5, 1)
        .setDepth(12 + (bed.y + 4) / 20)
        .setVisible(false)
      const notePin = this.add.graphics().setDepth(16 + (bed.y + 4) / 20).setVisible(false)
      notePin.fillStyle(0x4a2918).fillRect(bed.x + 10, bed.y + 1, 7, 6)
      notePin.fillStyle(0xefd19c).fillRect(bed.x + 11, bed.y + 2, 5, 3)
      notePin.fillStyle(0x7c4c2a).fillRect(bed.x + 13, bed.y + 6, 1, 4)

      const bloomTag = this.add.rectangle(bed.x - 13, bed.y - 10, 4, 4, 0xffe484).setDepth(28).setVisible(false)
      const coDot = this.add.rectangle(bed.x + 13, bed.y - 10, 3, 3, 0xffa6be).setDepth(28).setVisible(false)
      return { wetOverlay, flower, notePin, bloomTag, coDot }
    })

    this.selector = this.add.graphics().setDepth(28).setVisible(false)
    this.destination = this.add.graphics().setDepth(5).setVisible(false)
    this.destination.lineStyle(1, 0xfdf6e9, 0.92).strokeEllipse(0, 0, 12, 5)

    this.vaseFlower = this.add
      .image(GARDEN_PROPS.vase.x, GARDEN_PROPS.vase.y - 2, GARDEN_FLOWERS_ATLAS, vaseFlowerFrameName('sunflower', false))
      .setOrigin(0.5, 1)
      .setDepth(12 + 133 / 20)
      .setVisible(false)

    this.actorShadow = this.add
      .ellipse(GARDEN_PROPS.playerIdle.x, GARDEN_PROPS.playerIdle.y - 1, 12, 4, isWinterSeason() ? 0x6486ac : 0x264428, 0.30)
      .setDepth(11)
    this.actor = this.add
      .image(GARDEN_PROPS.playerIdle.x, GARDEN_PROPS.playerIdle.y, characterAtlasKey(this.identity.outfit), actorFrame(this.identity.character, 'up'))
      .setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
      .setDepth(12 + GARDEN_PROPS.playerIdle.y / 20)

    // 浮空 16-bit 像素近身交互提示牌（与主岛/小屋完全一致，支持点击或按 E / 空格触发）
    this.promptBg = this.add.graphics()
    this.promptText = this.add
      .text(0, 0, '', { fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_BODY_PX, color: '#3b2117', resolution: 3 })
      .setOrigin(0.5)
    const promptZone = this.add.zone(0, 0, 140, 32).setInteractive({ useHandCursor: true })
    promptZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation()
      this.tryInteract()
    })
    this.prompt = this.add.container(0, 0, [this.promptBg, this.promptText, promptZone]).setDepth(50).setVisible(false)

    this.lighting = new GardenLighting(this)
    this.ambience = new GardenAmbience(this)

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false) as Record<string, Phaser.Input.Keyboard.Key>
    this.input.keyboard!.enabled = true
    this.input.keyboard!.disableGlobalCapture()
    this.input.keyboard!.resetKeys()

    const onPointerDown = (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (this.blocked() || objects.length) return
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      const hit = hitGardenObject(wp, this.actorPos, this.gardenState)
      if (hit) {
        this.walkToInteraction(hit)
        return
      }
      // 点空地自由漫步（如果正开着花床操作卡，同步收起以便畅快走动）
      if (this.selectedSlot !== null) this.clearSelection(true)
      const clamped: Point = {
        x: Phaser.Math.Clamp(wp.x, GARDEN_GEOMETRY.walkable.x + 5, GARDEN_GEOMETRY.walkable.x + GARDEN_GEOMETRY.walkable.w - 5),
        y: Phaser.Math.Clamp(wp.y, GARDEN_GEOMETRY.walkable.y + 5, GARDEN_GEOMETRY.walkable.y + GARDEN_GEOMETRY.walkable.h - 2),
      }
      if (homeWalkable(GARDEN_GEOMETRY, clamped.x, clamped.y)) {
        this.goTo(clamped)
      }
    }

    const onKeyboard = (e: KeyboardEvent) => {
      if (this.blocked() || e.repeat || inUI(e.target)) return
      if (e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault()
        this.tryInteract()
      } else if (e.code === 'Escape') {
        if (this.selectedSlot !== null) this.clearSelection(true)
        else eventBus.emit('TRAVEL_REQUEST', { from: 'garden', to: 'island' })
      }
    }

    const onMove = (val: { x: number; y: number }) => {
      if (this.blocked()) return
      const x = Number.isFinite(val.x) ? Phaser.Math.Clamp(val.x, -1, 1) : 0
      const y = Number.isFinite(val.y) ? Phaser.Math.Clamp(val.y, -1, 1) : 0
      if (x || y) {
        this.cancelPath()
        if (this.selectedSlot !== null) this.clearSelection(true)
      }
      this.moveInput = { x, y }
    }
    const onInteract = () => this.tryInteract()
    const onInteractionReq = () => {
      if (!this.disposed) this.updateNearbyPrompt(true)
    }
    const onUiBusy = ({ busy }: { busy: boolean }) => {
      this.uiBusy = busy
      if (busy) {
        this.clearInput()
        this.cancelPath()
      }
      this.updateNearbyPrompt(true)
    }
    const onPanelOpen = () => {
      this.panelOpen = true
      this.clearInput()
      this.cancelPath()
      this.updateNearbyPrompt(true)
    }
    const onPanelClose = () => {
      this.panelOpen = false
      this.clearInput()
      this.updateNearbyPrompt(true)
    }
    const onSceneChanged = (s: SceneState) => {
      if (s.scene === 'garden' && s.transitioning) {
        this.leaving = true
        this.clearInput()
        this.cancelPath()
        this.room?.dispose()
        this.room = undefined
        this.updateNearbyPrompt(true)
      }
    }
    const onBlur = () => { this.clearInput() }
    const onVisibility = () => { if (document.hidden) this.clearInput() }

    this.fitCamera()
    const onResize = () => {
      this.fitCamera()
      this.updateNearbyPrompt(true)
    }
    this.scale.on('resize', onResize)
    this.input.on('pointerdown', onPointerDown)
    this.input.keyboard!.on('keydown', onKeyboard)
    this.game.events.on('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)

    const onIdentity = (id: IslandIdentity) => {
      this.identity = { ...id }
      this.actor.setTexture(characterAtlasKey(this.identity.outfit), actorFrame(this.identity.character, this.actorFacing))
    }
    const onStateUpdated = (state: GardenState) => {
      this.gardenState = state
      this.syncVisuals()
      this.updateNearbyPrompt(true)
    }
    const onSelectSlot = ({ slot }: { slot: number | null }) => {
      this.selectedSlot = slot
      if (slot !== null && GARDEN_BEDS[slot]) {
        const stand = nearestGardenStand(this.actorPos, bedStandCandidates(slot))
        this.goTo(stand, () => {
          this.actorFacing = facingToward(this.actorPos, GARDEN_BEDS[slot], this.actorFacing)
        })
      }
      this.redrawSelector()
      this.updateNearbyPrompt(true)
    }
    const onEffect = (fx: { type: 'plant' | 'water' | 'harvest'; slot: number; coNurtured?: boolean; flowerId?: FlowerId }) => {
      const bed = GARDEN_BEDS[fx.slot]
      if (!bed) return
      this.tendBounce = 0.45
      if (fx.type === 'plant') this.ambience.burstPlant(bed.x, bed.y)
      else if (fx.type === 'water') this.ambience.burstWater(bed.x, bed.y, Boolean(fx.coNurtured))
      else if (fx.type === 'harvest') {
        const col = fx.flowerId ? FLOWER_SWATCH[fx.flowerId].main : '#ffe082'
        this.ambience.burstHarvest(bed.x, bed.y, col)
      }
    }

    eventBus.on('IDENTITY_CHANGED', onIdentity)
    eventBus.on('GARDEN_STATE_UPDATED', onStateUpdated)
    eventBus.on('GARDEN_SELECT_SLOT', onSelectSlot)
    eventBus.on('GARDEN_EFFECT', onEffect)
    eventBus.on('GARDEN_UI_BUSY', onUiBusy)
    eventBus.on('MOVE_INPUT', onMove)
    eventBus.on('INTERACT', onInteract)
    eventBus.on('INTERACTION_REQUEST_STATE', onInteractionReq)
    eventBus.on('PANEL_OPENED', onPanelOpen)
    eventBus.on('PANEL_CLOSED', onPanelClose)
    eventBus.on('SCENE_CHANGED', onSceneChanged)
    const offSeason = onSeasonChange(() => {
      if (this.disposed) return
      const curHour = gardenHourNow()
      paintGardenBackdrop(this, curHour)
      this.cameras.main.setBackgroundColor(toHex(seasideMoodAt(curHour).skyTop))
      mountedProps.refreshSeason()
      this.actorShadow.setFillStyle(isWinterSeason() ? 0x6486ac : 0x264428, 0.30)
    })

    const cleanup = () => {
      if (this.disposed) return
      this.disposed = true
      this.leaving = true
      this.room?.dispose()
      this.room = undefined
      this.remoteActors?.destroy()
      this.remoteActors = undefined
      offSeason()
      this.clearInput()
      this.scale.off('resize', onResize)
      this.input.off('pointerdown', onPointerDown)
      this.input.keyboard?.off('keydown', onKeyboard)
      Object.values(this.keys).forEach((k) => this.input.keyboard?.removeKey(k))
      this.game.events.off('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      eventBus.off('IDENTITY_CHANGED', onIdentity)
      eventBus.off('GARDEN_STATE_UPDATED', onStateUpdated)
      eventBus.off('GARDEN_SELECT_SLOT', onSelectSlot)
      eventBus.off('GARDEN_EFFECT', onEffect)
      eventBus.off('GARDEN_UI_BUSY', onUiBusy)
      eventBus.off('MOVE_INPUT', onMove)
      eventBus.off('INTERACT', onInteract)
      eventBus.off('INTERACTION_REQUEST_STATE', onInteractionReq)
      eventBus.off('PANEL_OPENED', onPanelOpen)
      eventBus.off('PANEL_CLOSED', onPanelClose)
      eventBus.off('SCENE_CHANGED', onSceneChanged)
      eventBus.emit('INTERACTION_CHANGED', { label: null })
      this.lighting.destroy()
      this.ambience.destroy()
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)

    this.pushAudio(hour)
    this.updateNearbyPrompt(true)
    const lifetime = this.lifetime
    this.lastGardenRev = -1
    this.remoteActors = new RemoteActorLayer(this, {
      selfAccount: () => this.identity.account ?? this.identity.character,
      fallbackSpawn: () => ({ x: GARDEN_PROPS.playerIdle.x, y: GARDEN_PROPS.playerIdle.y, facing: 'up' }),
      depthForY: (y) => 12 + y / 20,
      shadowDepth: 11,
      shadowColor: isWinterSeason() ? 0x6486ac : 0x264428,
      shadowAlpha: 0.3,
      reducedMotion: () => this.reducedMotion.matches,
    })
    this.room = new FreeRoamRoomClient({
      room: 'garden',
      account: this.identity.account ?? this.identity.character,
      initialPosition: () => ({ x: this.actorPos.x, y: this.actorPos.y, facing: this.actorFacing }),
      onStatus: (view) => {
        if (lifetime !== this.lifetime || this.disposed || this.leaving) return
        if (view.state === 'expired') {
          this.room?.dispose()
          eventBus.emit('SESSION_EXPIRED', {})
          return
        }
        if (view.state !== 'connected') this.remoteActors?.clear()
      },
      onSnapshot: (snapshot) => {
        if (lifetime !== this.lifetime || this.disposed || this.leaving) return
        this.remoteActors?.syncMembers(snapshot.members)
        if (typeof snapshot.garden_rev === 'number') {
          if (this.lastGardenRev >= 0 && snapshot.garden_rev > this.lastGardenRev) {
            eventBus.emit('GARDEN_REFRESH_REQUEST', {})
          }
          this.lastGardenRev = snapshot.garden_rev
        }
      },
      onMemberPos: (pos) => {
        if (lifetime !== this.lifetime || this.disposed || this.leaving) return
        this.remoteActors?.applyPos(pos)
      },
    })
    this.room.start()
    eventBus.emit('SCENE_READY', { scene: 'garden', identity: this.identity })
    eventBus.emit('GARDEN_REQUEST_STATE', {})
  }

  private blocked(): boolean {
    return this.disposed || this.leaving || this.uiBusy || this.panelOpen
  }

  private clearInput(): void {
    this.moveInput = { x: 0, y: 0 }
    this.input.keyboard?.resetKeys()
  }

  private cancelPath(): void {
    this.path = []
    this.arrivalAction = undefined
    this.destination?.setVisible(false)
  }

  private clearSelection(notify: boolean): void {
    if (this.selectedSlot === null) return
    this.selectedSlot = null
    this.redrawSelector()
    if (notify) eventBus.emit('GARDEN_PLOT_SELECTED', { slot: null })
    this.updateNearbyPrompt(true)
  }

  private goTo(target: Point, onArrive?: () => void): void {
    this.cancelPath()
    const route = homeRoute(GARDEN_GEOMETRY, this.actorPos, target)
    if (!route) {
      if (onArrive && Math.hypot(target.x - this.actorPos.x, target.y - this.actorPos.y) < 30) onArrive()
      return
    }
    this.path = route
    this.arrivalAction = onArrive
    this.destination.setPosition(target.x, target.y).setVisible(true)
  }

  private walkToInteraction(hit: GardenInteraction): void {
    const run = () => this.executeInteraction(hit)
    if (Math.hypot(hit.point.x - this.actorPos.x, hit.point.y - this.actorPos.y) <= 10) {
      this.cancelPath()
      run()
      return
    }
    this.goTo(hit.point, run)
  }

  private tryInteract(): void {
    if (this.blocked()) return
    this.updateNearbyPrompt()
    if (this.nearby) this.executeInteraction(this.nearby)
  }

  private executeInteraction(item: GardenInteraction): void {
    if (this.blocked()) return
    this.cancelPath()
    this.actorFacing = facingToward(this.actorPos, item.point, this.actorFacing)
    if (item.kind === 'bed' && item.slot !== undefined) {
      this.selectedSlot = item.slot
      this.redrawSelector()
      eventBus.emit('GARDEN_PLOT_SELECTED', { slot: item.slot })
      this.updateNearbyPrompt(true)
    } else if (item.kind === 'almanac') {
      this.clearSelection(true)
      eventBus.emit('GARDEN_OPEN_MODAL', { modal: 'almanac' })
    } else if (item.kind === 'bouquets') {
      this.clearSelection(true)
      eventBus.emit('GARDEN_OPEN_MODAL', { modal: 'bouquets' })
    } else if (item.kind === 'exit') {
      eventBus.emit('TRAVEL_REQUEST', { from: 'garden', to: 'island' })
    }
  }

  private updateNearbyPrompt(force = false): void {
    const next = this.blocked() || this.selectedSlot !== null
      ? null
      : findNearbyGardenInteraction(this.actorPos, this.gardenState)
    this.nearby = next
    const label = next ? next.label : null
    if (force || label !== this.lastPromptLabel) {
      this.lastPromptLabel = label
      eventBus.emit('INTERACTION_CHANGED', { label })
    }
    if (!next) {
      this.prompt.setVisible(false)
      return
    }
    const text = `[E] ${next.label}`
    this.promptText.setText(text)
    const scale = screenTextScale(this.cameras.main.zoom)
    this.promptText.setScale(scale)
    const w = Math.max(46, this.promptText.displayWidth + 10)
    const h = Math.max(13, this.promptText.displayHeight + 5)
    this.promptBg.clear()
    this.promptBg.fillStyle(0x3b2117, 0.35).fillRect(-w / 2 + 1, -h / 2 + 1, w, h)
    this.promptBg.fillStyle(0xfdf6e9, 0.97).fillRect(-w / 2, -h / 2, w, h)
    this.promptBg.lineStyle(1, 0x6e4529, 1).strokeRect(-w / 2, -h / 2, w, h)
    const bob = this.reducedMotion.matches ? 0 : Math.sin(this.elapsed * 4) * 1.1
    this.prompt.setPosition(
      Phaser.Math.Clamp(next.promptX, 42, GARDEN_W - 42),
      Math.max(46, next.promptY + bob),
    ).setVisible(true)
  }

  private fitCamera(): void {
    const cam = this.cameras.main
    const vw = this.scale.width || 960
    const vh = this.scale.height || 640
    const compact = vw < 640
    const zoom = compact
      ? Math.max(1.12, Math.min(vw / 316, vh / 276))
      : Math.max(1.6, Math.min(vw / 356, vh / 264))
    cam.setZoom(zoom)
    cam.centerOn(GARDEN_W / 2, compact ? GARDEN_H / 2 + 12 : GARDEN_H / 2 + 8)
  }

  private redrawSelector(): void {
    this.selector.clear()
    if (this.selectedSlot === null || !GARDEN_BEDS[this.selectedSlot]) {
      this.selector.setVisible(false)
      return
    }
    const bed = GARDEN_BEDS[this.selectedSlot]
    const x = bed.x - 22
    const y = bed.y - 17
    this.selector.setVisible(true)
    this.selector.lineStyle(2, 0xfff2b2, 0.96).strokeRect(x, y, 44, 34)
    this.selector.fillStyle(0xffe082, 1)
    for (const [cx, cy] of [[x - 1, y - 1], [x + 42, y - 1], [x - 1, y + 32], [x + 42, y + 32]]) {
      this.selector.fillRect(cx, cy, 3, 3)
    }
  }

  private syncVisuals(): void {
    if (!this.gardenState) return
    const plots = this.gardenState.plots
    for (let i = 0; i < this.beds.length; i++) {
      const bv = this.beds[i]
      const p: GardenPlotState | undefined = plots[i]
      if (!p || p.stage === 'empty' || !p.flower_id) {
        bv.wetOverlay.setVisible(false)
        bv.flower.setVisible(false)
        bv.notePin.setVisible(false)
        bv.bloomTag.setVisible(false)
        bv.coDot.setVisible(false)
        continue
      }
      bv.wetOverlay.setVisible(p.soil_wet)
      const frame = flowerFrameName(p.flower_id, p.stage, p.stage === 'bloom' && p.co_nurtured)
      bv.flower.setTexture(flowerAtlasKey(p.flower_id, p.stage), frame).setVisible(true)
      bv.notePin.setVisible(Boolean(p.note))
      bv.bloomTag.setVisible(p.stage === 'bloom')
      bv.coDot.setVisible(p.co_nurtured)
    }

    const vase = this.gardenState.vase
    if (vase.flower_id) {
      const vFrame = vaseFlowerFrameName(vase.flower_id, vase.co_nurtured)
      this.vaseFlower.setTexture(flowerAtlasKey(vase.flower_id), vFrame).setVisible(true)
    } else {
      this.vaseFlower.setVisible(false)
    }

    this.basketRibbon.setVisible(this.gardenState.stats.unopened_bouquets > 0)
  }

  private pushAudio(hour: number): void {
    eventBus.emit('AUDIO_CONTEXT', {
      scene: 'garden',
      phase: phaseFromHour(hour),
      night: nightWeight(hour),
    })
  }

  private stepActor(dt: number): void {
    if (this.blocked()) {
      this.actor.setFrame(actorFrame(this.identity.character, this.actorFacing))
      this.room?.sendPosition(this.actorPos.x, this.actorPos.y, this.actorFacing, false)
      return
    }
    const kx = (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) - (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0)
    const ky = (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) - (this.keys.W.isDown || this.keys.UP.isDown ? 1 : 0)
    let vx = kx || this.moveInput.x
    let vy = ky || this.moveInput.y

    if (vx || vy) {
      this.cancelPath()
      if (this.selectedSlot !== null) this.clearSelection(true)
      const mag = Math.hypot(vx, vy)
      if (mag > 1) { vx /= mag; vy /= mag }
      const nx = this.actorPos.x + vx * WALK_SPEED * dt
      const ny = this.actorPos.y + vy * WALK_SPEED * dt
      let moved = false
      if (homeWalkable(GARDEN_GEOMETRY, nx, ny)) {
        this.actorPos.x = nx; this.actorPos.y = ny; moved = true
      } else {
        if (vx && homeWalkable(GARDEN_GEOMETRY, nx, this.actorPos.y)) { this.actorPos.x = nx; moved = true }
        if (vy && homeWalkable(GARDEN_GEOMETRY, this.actorPos.x, ny)) { this.actorPos.y = ny; moved = true }
      }
      this.actorFacing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'
      if (moved) {
        this.walkClock += dt
        this.actor.setFrame(actorFrame(this.identity.character, this.actorFacing, true, this.walkClock * 1000))
      } else {
        this.actor.setFrame(actorFrame(this.identity.character, this.actorFacing))
      }
    } else if (this.path.length > 0) {
      const next = this.path[0]
      const dx = next.x - this.actorPos.x
      const dy = next.y - this.actorPos.y
      const dist = Math.hypot(dx, dy)
      const step = WALK_SPEED * 1.15 * dt
      if (dist <= step + 0.8) {
        this.actorPos.x = next.x
        this.actorPos.y = next.y
        this.path.shift()
        if (this.path.length === 0) {
          this.destination.setVisible(false)
          const done = this.arrivalAction
          this.arrivalAction = undefined
          done?.()
        }
      } else {
        this.actorPos.x += (dx / dist) * step
        this.actorPos.y += (dy / dist) * step
        this.actorFacing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
        this.walkClock += dt
        this.actor.setTexture(characterAtlasKey(this.identity.outfit), actorFrame(this.identity.character, this.actorFacing, true, this.walkClock * 1000))
      }
    } else {
      this.actor.setTexture(characterAtlasKey(this.identity.outfit), actorFrame(this.identity.character, this.actorFacing))
    }

    let hop = 0
    if (this.tendBounce > 0) {
      this.tendBounce = Math.max(0, this.tendBounce - dt)
      hop = this.reducedMotion.matches ? 0 : Math.sin((this.tendBounce / 0.45) * Math.PI) * 3
    }
    this.actor.setPosition(this.actorPos.x, this.actorPos.y - hop)
    this.actorShadow.setPosition(this.actorPos.x, this.actorPos.y - 1)
    this.actor.setDepth(12 + this.actorPos.y / 20)
    const isMoving = !this.blocked() && (
      Math.hypot(vx, vy) > 0.05 || this.path.length > 0
    )
    this.room?.sendPosition(this.actorPos.x, this.actorPos.y, this.actorFacing, isMoving)
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05)
    this.elapsed += dt
    this.audioTimer += dt

    const hour = gardenHourNow()
    const bucket = Math.floor(hour * 6)
    if (bucket !== this.lastBgBucket) {
      this.lastBgBucket = bucket
      paintGardenBackdrop(this, hour)
      this.cameras.main.setBackgroundColor(toHex(seasideMoodAt(hour).skyTop))
    }
    if (this.audioTimer >= 12) {
      this.audioTimer = 0
      this.pushAudio(hour)
    }

    this.stepActor(dt)
    this.remoteActors?.update(Math.min(delta, 50))
    this.updateNearbyPrompt()

    const reduced = this.reducedMotion.matches
    const plots = this.gardenState?.plots ?? []
    let hasBloom = false
    const glowSlots = GARDEN_BEDS.map((_, i) => {
      const p = plots[i]
      if (!p || p.stage !== 'bloom') return false
      hasBloom = true
      return (
        p.co_nurtured ||
        p.flower_id === 'lily' ||
        p.flower_id === 'cotton' ||
        p.flower_id === 'winterberry' ||
        p.flower_id === 'mistletoe'
      )
    })

    for (let i = 0; i < this.beds.length; i++) {
      const bv = this.beds[i]
      const p = plots[i]
      if (p && p.stage !== 'empty' && !reduced) {
        const sway = Math.sin(this.elapsed * 2.1 + i * 1.1) * (p.stage === 'bloom' ? 0.045 : 0.025)
        bv.flower.setRotation(sway)
      } else {
        bv.flower.setRotation(0)
      }
      if (bv.bloomTag.visible && !reduced) {
        bv.bloomTag.setAlpha(0.55 + 0.45 * Math.sin(this.elapsed * 3.4 + i))
      }
    }

    if (this.basketRibbon.visible) {
      this.basketRibbon.setY(
        this.basketRibbonBaseY + (reduced ? 0 : Math.sin(this.elapsed * 4.2) * 1.2),
      )
    }

    this.lighting.update(hour, this.elapsed, glowSlots, reduced)
    this.ambience.update(hour, this.elapsed, dt, hasBloom, reduced)
  }
}
