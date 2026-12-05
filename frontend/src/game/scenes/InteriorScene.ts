import Phaser from 'phaser'
import { worldZoom } from '../../visual/layout'
import { PIXEL_FONT_FAMILY, SCREEN_BODY_PX, screenTextScale } from '../../visual/screenText'
import { HomeRoomClient, SharedProgramClock } from '../../interior/room'
import type { HomeSnapshot, HomeMember, HomeView } from '../../interior/room'
import type { RoomTiming } from '../../seaside/types'
import { CHARACTER_ORIGIN, HOME_ATLAS, HOME_PROP_KEYS, actorFrame, characterAtlasKey, pickFacing, type Facing } from '../../visual/artV2'
import { nightWeight } from '../../audio/types'
import { homeRoute, homeSegmentClear, homeWalkable, type Point, type Rect } from '../../interior/navigation'
import { eventBus, type GameEvents, type InteriorState, type IslandIdentity, type Phase, type SceneState } from '../EventBus'
import { ANNIV180_CAKE_TABLE, ATTIC_LADDER, DOOR_PARCEL, WARDROBE_RACK, WAREHOUSE_CHEST, applyHomeFixtures, createInteriorArt, HOME_LAYOUT, interiorNight, paintInteriorBackdrop, paintInteriorTV, type HomeFixtureImages } from '../art/interior'
import { InteriorDecorRenderer } from '../art/interiorDecor'
import { InteriorLighting } from '../art/interiorLighting'
import { SubsceneSnowLayer } from '../art/subsceneSnow'
import { RemoteActorLayer } from '../rooms/RemoteActorLayer'
import { getActiveSeason, isDecorEnabled, isWinterSeason, onSeasonChange } from '../../visual/season'

const WALL_CALENDAR = { visual: { x: 200, y: 41, w: 26, h: 30 }, stand: { x: 213, y: 122 } } as const
type Interaction = { point: Point; label: string; kind: 'fireplace' | 'tv' | 'sofa' | 'door' | 'calendar' | 'study' | 'wardrobe' | 'warehouse' | 'parcel' | 'cake'; seat?: 0 | 1; parcelId?: number }
const contains = (rect: Rect, p: Point) => p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const inUI = (target: EventTarget | null) => target instanceof HTMLElement && !!target.closest('button, input, textarea, select, a, [contenteditable="true"], [role="button"]')

/** 本地走动与服务器确认的沙发/电视共存，远端只显示已入座成员。 */
export class InteriorScene extends Phaser.Scene {
  private room?: HomeRoomClient
  private connection: HomeView = { state: 'joining', pending: false }
  private members: HomeMember[] = []
  private remoteActors = new Map<string, Phaser.GameObjects.Image>()
  private remoteWalkLayer?: RemoteActorLayer
  private program = new SharedProgramClock()
  private confirmedSeat: 0 | 1 | null = null
  private resumingConnection = false
  private afterStand?: () => void
  private lifetime = 0
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private player!: Phaser.GameObjects.Sprite
  private shadow!: Phaser.GameObjects.Ellipse
  private fire!: Phaser.GameObjects.Image
  private screen!: Phaser.GameObjects.Image
  private lighting!: InteriorLighting
  private decor!: InteriorDecorRenderer
  private fixtureImages: HomeFixtureImages = {}
  private windowSnow?: SubsceneSnowLayer
  private destination!: Phaser.GameObjects.Graphics
  private prompt!: Phaser.GameObjects.Container
  private promptText!: Phaser.GameObjects.Text
  private promptBg!: Phaser.GameObjects.Graphics
  private keys!: Record<string, Phaser.Input.Keyboard.Key>
  private pose: InteriorState['pose'] = 'walking'
  private seat: 0 | 1 | null = null
  private television = false
  private channel: InteriorState['channel'] = 0
  private phase: Phase = 'day'
  private hour = 12
  private panelOpen = false
  private leaving = false
  private disposed = false
  private moveInput = { x: 0, y: 0 }
  private path: Point[] = []
  private arrival?: () => void
  private facing: 'front' | 'back' | 'side' = 'front'
  private flip = false
  private walkClock = 0
  private interaction: Interaction | null = null
  private lastLabel: string | null = null
  private nearTV = false
  private nearSofa = false
  private notice?: string
  private noticeTimer?: Phaser.Time.TimerEvent
  private noticeEpoch = 0
  private seatTween?: Phaser.Tweens.Tween
  private finishMotion?: () => void
  private motionReturn?: Point
  private tvTween?: Phaser.Tweens.Tween
  private actionEpoch = 0
  private tvEpoch = 0
  private clockTimer = 0
  private tvTimer = 0
  private backdropKey = -1
  private elapsed = 0
  private fireBoostUntil = 0
  private cameraCenter: Point = { x: 160, y: 120 }
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor() { super('Interior') }

  init(identity?: IslandIdentity): void {
    this.lifetime++
    this.identity = identity ? { ...identity } : { character: 'bear', display: '小熊' }
  }

  create(): void {
    this.disposed = false; this.leaving = false; this.panelOpen = false
    this.pose = 'walking'; this.seat = null; this.television = false; this.channel = 0
    this.path = []; this.arrival = undefined; this.moveInput = { x: 0, y: 0 }
    this.notice = undefined; this.lastLabel = null; this.interaction = null; this.nearTV = false; this.nearSofa = false
    this.noticeEpoch++
    this.elapsed = 0; this.fireBoostUntil = 0
    this.members = []; this.remoteActors = new Map(); this.confirmedSeat = null; this.resumingConnection = false; this.afterStand = undefined
    this.connection = { state: 'joining', pending: false }; this.program = new SharedProgramClock()
    this.clockTimer = 0; this.tvTimer = 0; this.backdropKey = -1; this.facing = 'front'; this.flip = false
    this.seatTween = undefined; this.tvTween = undefined; this.finishMotion = undefined; this.motionReturn = undefined
    this.cameras.main.setBackgroundColor('#2b1b45')
    this.fixtureImages = createInteriorArt(this)
    this.readClock()
    this.screen = this.add.image(HOME_LAYOUT.tvScreen.x, HOME_LAYOUT.tvScreen.y, 'home-tv').setOrigin(0).setDepth(117.5)
    this.fire = this.add.image(HOME_LAYOUT.fire.x, HOME_LAYOUT.fire.y, HOME_ATLAS, 'fire-0-day').setOrigin(0).setDepth(117.5)
    this.lighting = new InteriorLighting(this)
    this.decor = new InteriorDecorRenderer(this, 'home', (fixtures) => {
      applyHomeFixtures(this.fixtureImages, fixtures)
    })
    this.windowSnow = new SubsceneSnowLayer(this, { x: 242, y: 36, w: 39, h: 49 }, 14, 2.5, false)
    this.windowSnow.setVisible(isWinterSeason())
    this.player = this.add.sprite(HOME_LAYOUT.door.x, HOME_LAYOUT.door.y, characterAtlasKey(this.identity.outfit), actorFrame(this.identity.character, 'down')).setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
    this.shadow = this.add.ellipse(this.player.x, this.player.y - 1, 12, 4, 0x3b2117, .23).setDepth(1)
    this.destination = this.add.graphics().setDepth(2).setVisible(false)
    this.destination.lineStyle(1, 0xfdf6e9).strokeEllipse(0, 0, 12, 5)
    this.promptBg = this.add.graphics()
    this.promptText = this.add.text(0, 0, '', { fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_BODY_PX, color: '#3b2117', resolution: 3 }).setOrigin(.5)
    const promptZone = this.add.zone(0, 0, 170, 44).setInteractive({ useHandCursor: true })
    this.prompt = this.add.container(0, 0, [this.promptBg, this.promptText, promptZone]).setDepth(500).setVisible(false)
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false) as Record<string, Phaser.Input.Keyboard.Key>
    this.input.keyboard!.enabled = true; this.input.keyboard!.disableGlobalCapture(); this.input.keyboard!.resetKeys()

    const onPointer = (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (this.blocked() || objects.length) return
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      if (this.decor.isDecorating) { this.decor.onPointerDown(p.x, p.y); return }
      const furniture = this.clickedFurniture(p)
      if (furniture) { this.goTo(furniture.point, () => this.interact(furniture), furniture.kind === 'sofa' ? furniture.seat : undefined); return }
      if (!homeWalkable(HOME_LAYOUT, p.x, p.y)) { this.say('沿着空着的木地板走一走吧。'); return }
      if (this.pose === 'seated') this.stand(() => this.goTo(p))
      else this.goTo(p)
    }
    const onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (this.blocked() || !this.decor.isDecorating) return
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      this.decor.onPointerMove(p.x, p.y)
    }
    const onDecorateStart = (payload: GameEvents['INTERIOR_DECORATE_START']) => {
      if (this.disposed || this.leaving) return
      if (payload.scene && payload.scene !== 'home') return
      this.clearInput(); this.cancelAction()
      if (this.pose === 'seated') this.stand()
      this.decor.startDecorate(payload.inventory, payload.placements, payload.initialItem, payload.fixtures, payload.otherUsed)
      this.updatePrompt(true)
    }
    const onDecorateCmd = (cmd: GameEvents['INTERIOR_DECORATE_CMD']) => {
      if (this.disposed || !this.decor.isDecorating) return
      this.decor.handleCommand(cmd)
      this.updatePrompt(true)
    }
    const onPrompt = () => this.tryInteract()
    const onMove = (value: { x: number; y: number }) => {
      if (this.blocked() || this.pose === 'seated') return
      const x = Number.isFinite(value.x) ? Phaser.Math.Clamp(value.x, -1, 1) : 0
      const y = Number.isFinite(value.y) ? Phaser.Math.Clamp(value.y, -1, 1) : 0
      if (x || y) this.cancelAction()
      this.moveInput = { x, y }
    }
    const onInteract = () => this.tryInteract()
    const onState = () => { if (!this.disposed && !this.leaving) { this.publish(); this.updatePrompt(true) } }
    const onInteractionState = () => { if (!this.disposed) this.updatePrompt(true) }
    const onAction = (value: GameEvents['INTERIOR_ACTION']) => {
      if (this.blocked()) return
      if (value.action === 'reconnect') { this.room?.retry(); return }
      if (value.action === 'sit-left' || value.action === 'sit-right') {
        const seat = value.action === 'sit-left' ? 0 : 1
        this.goTo(HOME_LAYOUT.standPoints[seat], () => this.sit(seat), seat); return
      }
      if (value.action === 'stand') this.stand()
      else if (this.pose === 'seated' || (this.pose === 'walking' && distance(this.player, HOME_LAYOUT.tv) < 28)) this.changeTV(value.action)
    }
    const onOpen = () => {
      this.panelOpen = true; this.clearInput(); this.cancelAction(); this.updatePrompt(true)
      this.input.keyboard!.enabled = false; this.input.keyboard!.disableGlobalCapture()
    }
    const onClose = () => {
      this.panelOpen = false; this.clearInput()
      if (!this.leaving) { this.input.keyboard!.enabled = true; this.publish(); this.updatePrompt(true) }
    }
    const onBlur = () => { this.clearInput(); this.cancelAction() }
    const onVisibility = () => { if (document.hidden) onBlur() }
    const onIdentity = (value: IslandIdentity) => { this.identity = { ...value }; this.drawPlayer(); this.publish() }
    const onScene = (value: SceneState) => {
      if (value.scene === 'interior' && value.transitioning) {
        this.leaving = true; this.clearInput(); this.stopActivities(); this.room?.dispose(); this.updatePrompt(true)
        this.input.keyboard!.enabled = false; this.input.keyboard!.disableGlobalCapture()
      }
    }
    const onKeyboard = (e: KeyboardEvent) => {
      if (this.blocked() || e.repeat || inUI(e.target)) return
      if (this.decor.isDecorating) {
        if (e.code === 'Escape') this.decor.handleCommand({ action: 'cancel' })
        else if (e.code === 'KeyF') this.decor.handleCommand({ action: 'flip' })
        else if (e.code === 'Backspace' || e.code === 'Delete') this.decor.handleCommand({ action: 'remove-selected' })
        return
      }
      if (e.code === 'Escape') this.returnToIsland()
      if (e.code === 'KeyE' || e.code === 'Space') this.tryInteract()
    }
    const onReduced = () => {
      if (this.reducedMotion.matches) {
        const finish = this.finishMotion; this.seatTween?.stop(); this.seatTween = undefined; finish?.()
        this.tvEpoch++; this.tvTween?.stop(); this.tvTween = undefined; this.screen.setAlpha(1)
        this.fireBoostUntil = 0
      }
      this.drawTV(); this.drawPlayer()
    }
    this.input.on('pointerdown', onPointer); this.input.on('pointermove', onPointerMove); promptZone.on('pointerdown', onPrompt)
    this.input.keyboard!.on('keydown', onKeyboard)
    this.scale.on('resize', this.fitView, this); this.game.events.on('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility); this.reducedMotion.addEventListener('change', onReduced)
    eventBus.on('MOVE_INPUT', onMove); eventBus.on('INTERACT', onInteract)
    eventBus.on('INTERACTION_REQUEST_STATE', onInteractionState)
    eventBus.on('INTERIOR_ACTION', onAction); eventBus.on('INTERIOR_REQUEST_STATE', onState)
    eventBus.on('INTERIOR_DECORATE_START', onDecorateStart); eventBus.on('INTERIOR_DECORATE_CMD', onDecorateCmd)
    eventBus.on('PANEL_OPENED', onOpen); eventBus.on('PANEL_CLOSED', onClose)
    eventBus.on('IDENTITY_CHANGED', onIdentity); eventBus.on('SCENE_CHANGED', onScene)
    const offSeason = onSeasonChange(() => {
      if (this.disposed) return
      this.backdropKey = -1
      paintInteriorBackdrop(this, this.hour)
      this.windowSnow?.setVisible(isWinterSeason())
    })
    const cleanup = () => {
      if (this.disposed) return
      this.disposed = true; this.leaving = true; this.clearInput(); this.stopActivities(); this.room?.dispose()
      this.clearRemotes(); this.remoteWalkLayer?.destroy(); this.remoteWalkLayer = undefined
      this.decor?.destroy(); this.windowSnow?.destroy(); this.windowSnow = undefined
      offSeason()
      this.noticeEpoch++
      this.noticeTimer?.remove(false); this.noticeTimer = undefined
      this.input.off('pointerdown', onPointer); this.input.off('pointermove', onPointerMove); promptZone.off('pointerdown', onPrompt)
      this.input.keyboard!.off('keydown', onKeyboard)
      Object.values(this.keys).forEach(key => this.input.keyboard!.removeKey(key))
      this.input.keyboard!.disableGlobalCapture()
      this.scale.off('resize', this.fitView, this); this.game.events.off('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility); this.reducedMotion.removeEventListener('change', onReduced)
      eventBus.off('MOVE_INPUT', onMove); eventBus.off('INTERACT', onInteract)
      eventBus.off('INTERACTION_REQUEST_STATE', onInteractionState)
      eventBus.off('INTERIOR_ACTION', onAction); eventBus.off('INTERIOR_REQUEST_STATE', onState)
      eventBus.off('INTERIOR_DECORATE_START', onDecorateStart); eventBus.off('INTERIOR_DECORATE_CMD', onDecorateCmd)
      eventBus.off('PANEL_OPENED', onOpen); eventBus.off('PANEL_CLOSED', onClose)
      eventBus.off('IDENTITY_CHANGED', onIdentity); eventBus.off('SCENE_CHANGED', onScene)
      eventBus.emit('INTERACTION_CHANGED', { label: null })
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup); this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    this.fitView(); this.drawTV(); this.drawPlayer(); this.updatePrompt(true); this.publish()
    this.lighting.update({
      night: interiorNight(this.hour),
      elapsed: 0,
      boosted: false,
      tvOn: this.television,
      tvChannel: this.channel,
      reducedMotion: this.reducedMotion.matches,
    }, true)
    if (!this.reducedMotion.matches) this.cameras.main.fadeIn(280)
    const lifetime = this.lifetime
    this.remoteWalkLayer = new RemoteActorLayer(this, {
      selfAccount: () => this.identity.account ?? this.identity.character,
      fallbackSpawn: () => ({ x: HOME_LAYOUT.door.x, y: HOME_LAYOUT.door.y, facing: 'up' }),
      depthForY: (y) => y,
      shadowDepth: 1,
      shadowColor: 0x3b2117,
      shadowAlpha: 0.23,
      reducedMotion: () => this.reducedMotion.matches,
    })
    this.room = new HomeRoomClient({ account: this.identity.account ?? this.identity.character,
      initialPosition: () => ({ x: this.player.x, y: this.player.y, facing: this.currentFacing() }),
      onStatus: view => {
        if (this.disposed || this.leaving || lifetime !== this.lifetime) return
        this.connection = view
        if (view.state !== 'connected') {
          if (view.state === 'away' || view.state === 'reconnecting') this.resumingConnection = true
          this.members = []; this.clearRemotes(); this.clearInput(); this.stopActivities()
          if (this.seat !== null) this.player.setPosition(HOME_LAYOUT.standPoints[this.seat].x, HOME_LAYOUT.standPoints[this.seat].y)
          this.pose = 'walking'; this.seat = null; this.confirmedSeat = null; this.afterStand = undefined
          this.drawPlayer()
          if (view.state === 'expired') eventBus.emit('SESSION_EXPIRED', {})
        }
        this.publish()
      },
      onSnapshot: (snapshot, timing) => {
        if (!this.disposed && !this.leaving && lifetime === this.lifetime) this.receive(snapshot, timing)
      },
      onMemberPos: pos => {
        if (!this.disposed && !this.leaving && lifetime === this.lifetime) this.remoteWalkLayer?.applyPos(pos)
      },
    })
    this.room.start()
    eventBus.emit('SCENE_READY', { scene: 'interior', identity: { ...this.identity } })
  }

  private blocked(): boolean { return this.disposed || this.leaving || this.panelOpen }
  private clearInput(): void { this.moveInput = { x: 0, y: 0 }; this.input.keyboard?.resetKeys() }

  private stopActivities(): void {
    this.actionEpoch++; this.tvEpoch++; this.path = []; this.arrival = undefined
    this.seatTween?.stop(); this.seatTween = undefined; this.finishMotion = undefined
    this.tvTween?.stop(); this.tvTween = undefined
    this.destination?.setVisible(false)
  }

  private cancelAction(): void {
    const finish = this.finishMotion
    this.actionEpoch++; this.path = []; this.arrival = undefined
    this.seatTween?.stop(); this.seatTween = undefined; this.finishMotion = undefined
    this.afterStand = undefined
    if (finish) { this.applyConfirmedSeat(false); this.destination?.setVisible(false); return }
    if (this.pose === 'approaching') {
      if (this.motionReturn) this.player.setPosition(this.motionReturn.x, this.motionReturn.y)
      // 起身被失焦、面板或方向输入打断后，进度文案也必须随动作结束。
      this.notice = undefined
      this.pose = 'walking'; this.seat = null; this.motionReturn = undefined; this.drawPlayer(); this.publish()
    }
    this.destination?.setVisible(false)
  }

  private goTo(point: Point, action?: () => void, seat?: 0 | 1): void {
    if (this.blocked()) return
    if (this.pose === 'seated') { this.stand(() => this.goTo(point, action, seat)); return }
    this.cancelAction()
    const route = homeRoute(HOME_LAYOUT, this.player, point)
    if (!route) { this.say('这里暂时走不过去，换个空地方试试。'); return }
    this.path = route; this.arrival = action; this.notice = undefined
    if (seat !== undefined) { this.pose = 'approaching'; this.seat = seat; this.publish() }
    this.destination.setPosition(point.x, point.y).setVisible(true)
  }

  private clickedFurniture(point: Point): Interaction | null {
    if (contains(HOME_LAYOUT.sofaVisual, point)) {
      const seat: 0 | 1 = point.x < (HOME_LAYOUT.seats[0].x + HOME_LAYOUT.seats[1].x) / 2 ? 0 : 1
      return { kind: 'sofa', seat, point: HOME_LAYOUT.standPoints[seat], label: '坐一会儿' }
    }
    if (contains(HOME_LAYOUT.televisionVisual, point)) return { kind: 'tv', point: HOME_LAYOUT.tv, label: '电视 · 开关' }
    if (contains(ATTIC_LADDER.visual, point)) return { kind: 'study', point: ATTIC_LADDER.stand, label: '上阁楼 · 双人自习室' }
    if (contains(WALL_CALENDAR.visual, point)) return { kind: 'calendar', point: WALL_CALENDAR.stand, label: '挂历 · 记忆日历' }
    if (contains(WARDROBE_RACK.visual, point)) return { kind: 'wardrobe', point: WARDROBE_RACK.stand, label: '衣帽架 · 换身衣服' }
    if (isDecorEnabled() && contains(WAREHOUSE_CHEST.visual, point)) return { kind: 'warehouse', point: WAREHOUSE_CHEST.stand, label: '储物箱 · 共享仓库' }
    const pending = isDecorEnabled() ? this.decor.topPendingParcel : null
    if (pending && contains(DOOR_PARCEL.visual, point)) {
      const parcelTitle = getActiveSeason() === 'winter' ? '暖冬快递 · 拆开看看' : '圣诞快递 · 拆开看看'
      return { kind: 'parcel', point: DOOR_PARCEL.stand, parcelId: pending.id, label: parcelTitle }
    }
    if (this.fixtureImages.annivCake && contains(ANNIV180_CAKE_TABLE.visual, point)) {
      return { kind: 'cake', point: ANNIV180_CAKE_TABLE.stand, label: '180天大蛋糕 · 许个愿' }
    }
    if (contains(HOME_LAYOUT.fireplaceVisual, point)) return { kind: 'fireplace', point: HOME_LAYOUT.fireplace, label: '拨一拨炉火' }
    if (contains({ x: 252, y: 214, w: 40, h: 20 }, point)) return { kind: 'door', point: HOME_LAYOUT.door, label: '回到小岛' }
    return null
  }

  private tryInteract(): void {
    if (this.blocked()) return
    if (this.pose === 'seated') { this.stand(); return }
    if (this.pose === 'approaching') return
    this.updatePrompt()
    if (this.interaction) this.interact(this.interaction)
  }

  private interact(value: Interaction): void {
    if (this.blocked() || distance(this.player, value.point) > 29) return
    this.path = []; this.arrival = undefined; this.destination.setVisible(false)
    if (value.kind === 'door') this.returnToIsland()
    else if (value.kind === 'study') eventBus.emit('TRAVEL_REQUEST', { from: 'interior', to: 'study' })
    else if (value.kind === 'calendar') eventBus.emit('OPEN_CALENDAR', {})
    else if (value.kind === 'wardrobe') eventBus.emit('OPEN_WARDROBE', {})
    else if (value.kind === 'warehouse') eventBus.emit('OPEN_WAREHOUSE', {})
    else if (value.kind === 'parcel') eventBus.emit('OPEN_PARCEL_SIGN', { parcelId: value.parcelId })
    else if (value.kind === 'cake') {
      this.fireBoostUntil = this.elapsed + 1800
      this.say('180 天快乐！五支烛火暖暖亮着，愿往后的每个季节都有彼此。')
    }
    else if (value.kind === 'fireplace') { this.fireBoostUntil = this.elapsed + 1600; this.say('炉火暖了一些，慢慢待着就好。') }
    else if (value.kind === 'tv') this.changeTV('tv-toggle')
    else this.sit(value.seat ?? 0)
  }

  private sit(seat: 0 | 1): void {
    if (this.pose === 'seated' || !this.canShare()) return
    if (distance(this.player, HOME_LAYOUT.standPoints[seat]) > 2) {
      this.goTo(HOME_LAYOUT.standPoints[seat], () => this.sit(seat), seat); return
    }
    this.clearInput()
    const lifetime = this.lifetime
    void this.room?.setSeat(seat).then(ok => {
      if (!ok && lifetime === this.lifetime && !this.disposed && !this.leaving && this.confirmedSeat === null) this.cancelAction()
    })
  }

  private stand(after?: () => void): void {
    if (this.blocked() || this.pose !== 'seated' || !this.canShare()) return
    this.afterStand = after
    const lifetime = this.lifetime
    void this.room?.setSeat(null).then(ok => { if (!ok && lifetime === this.lifetime) this.afterStand = undefined })
  }

  private canShare(): boolean { return !this.blocked() && this.connection.state === 'connected' && !this.connection.pending }

  private changeTV(action: 'tv-toggle' | 'tv-next'): void {
    if (!this.canShare() || (action === 'tv-next' && !this.television)) return
    void this.room?.setTelevision(action === 'tv-toggle' ? 'toggle' : 'next')
  }

  private receive(snapshot: HomeSnapshot, timing: RoomTiming): void {
    this.program.update(snapshot, timing)
    const self = snapshot.members.find(m => m.account === (this.identity.account ?? this.identity.character))
    if (!self) return
    const previous = this.confirmedSeat
    const resuming = this.resumingConnection
    this.resumingConnection = false
    this.members = snapshot.members
    this.confirmedSeat = self.seat
    this.television = snapshot.television.powered; this.channel = snapshot.television.channel
    if (isDecorEnabled()) {
      this.decor.setSnapshotData(snapshot.placements, snapshot.pending_parcels, snapshot.fixtures)
    } else {
      this.decor.setSnapshotData([], [], {})
    }
    if (previous !== this.confirmedSeat) this.applyConfirmedSeat(!resuming && !this.panelOpen && !this.reducedMotion.matches, previous)
    this.drawRemotes(); this.drawTV(); this.publish(); this.updatePrompt(true)
  }

  private applyConfirmedSeat(animate: boolean, previous: 0 | 1 | null = this.seat): void {
    this.seatTween?.stop(); this.seatTween = undefined
    this.path = []; this.arrival = undefined; this.destination.setVisible(false)
    const seat = this.confirmedSeat
    const target = seat !== null ? HOME_LAYOUT.seats[seat] : HOME_LAYOUT.standPoints[previous ?? 0]
    const epoch = ++this.actionEpoch
    const complete = () => {
      if (this.disposed || this.leaving || epoch !== this.actionEpoch) return
      this.finishMotion = undefined; this.seatTween = undefined; this.motionReturn = undefined
      this.player.setPosition(target.x, target.y)
      this.pose = seat === null ? 'walking' : 'seated'; this.seat = seat
      this.facing = seat === null ? 'front' : 'back'; this.flip = false
      this.drawPlayer(); this.publish(); this.updatePrompt(true)
      const after = this.afterStand; this.afterStand = undefined
      if (seat === null && !this.blocked()) after?.()
    }
    this.pose = 'approaching'; this.seat = seat ?? previous
    this.finishMotion = complete
    if (!animate) { complete(); return }
    this.seatTween = this.tweens.add({ targets: this.player, x: target.x, y: target.y,
      duration: seat === null ? 350 : 460, ease: 'Sine.easeInOut', onComplete: complete })
  }

  private clearRemotes(): void {
    this.remoteActors.forEach(actor => actor.destroy()); this.remoteActors.clear()
    this.remoteWalkLayer?.clear()
  }

  private currentFacing(): Facing {
    return this.facing === 'front' ? 'down' : this.facing === 'back' ? 'up' : this.flip ? 'left' : 'right'
  }

  private drawRemotes(): void {
    const selfAcc = this.identity.account ?? this.identity.character
    const seated = this.members.filter(m => m.account !== selfAcc && m.pose === 'seated' && m.seat !== null)
    const standing = this.members.filter(m => m.account !== selfAcc && (m.pose !== 'seated' || m.seat === null))
    for (const [account, actor] of this.remoteActors) if (!seated.some(m => m.account === account)) {
      actor.destroy(); this.remoteActors.delete(account)
    }
    for (const member of seated) {
      const point = HOME_LAYOUT.seats[member.seat!]
      let actor = this.remoteActors.get(member.account)
      const atlas = characterAtlasKey(member.outfit)
      const frame = `${member.sprite}-sit-up`
      if (!actor) {
        actor = this.add.image(point.x, point.y, atlas, frame).setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
        this.remoteActors.set(member.account, actor)
      }
      actor.setTexture(atlas, frame).setPosition(point.x, point.y).setDepth(200)
    }
    this.remoteWalkLayer?.syncMembers(standing)
  }

  private say(message: string): void {
    this.noticeTimer?.remove(false); this.notice = message; this.publish()
    const epoch = ++this.noticeEpoch
    this.noticeTimer = this.time.delayedCall(2600, () => {
      if (this.disposed || this.leaving || epoch !== this.noticeEpoch) return
      this.notice = undefined; this.noticeTimer = undefined; this.publish()
    })
  }

  private returnToIsland(): void { if (!this.blocked()) eventBus.emit('TRAVEL_REQUEST', { from: 'interior', to: 'island' }) }

  private publish(): void {
    if (this.disposed || this.leaving) return
    eventBus.emit('INTERIOR_STATE', { connection: { state: this.connection.state, pending: this.connection.pending, message: this.connection.message }, members: this.members, companion: this.members.find(m => m.account !== (this.identity.account ?? this.identity.character)), pose: this.pose, seat: this.seat, television: this.television, channel: this.channel, phase: this.phase, nearSofa: !this.panelOpen && this.pose === 'walking' && HOME_LAYOUT.standPoints.some(point => distance(this.player, point) < 28), nearTelevision: !this.panelOpen && this.pose === 'walking' && distance(this.player, HOME_LAYOUT.tv) < 28, notice: this.notice })
  }

  private updatePrompt(force = false): void {
    const options: Interaction[] = [
      { kind: 'fireplace', point: HOME_LAYOUT.fireplace, label: '拨一拨炉火' },
      { kind: 'study', point: ATTIC_LADDER.stand, label: '上阁楼 · 双人自习室' },
      { kind: 'tv', point: HOME_LAYOUT.tv, label: this.television ? '电视 · 关掉' : '电视 · 打开' },
      { kind: 'calendar', point: WALL_CALENDAR.stand, label: '挂历 · 记忆日历' },
      { kind: 'wardrobe', point: WARDROBE_RACK.stand, label: '衣帽架 · 换身衣服' },
      ...(isDecorEnabled()
        ? [{ kind: 'warehouse' as const, point: WAREHOUSE_CHEST.stand, label: '储物箱 · 共享仓库' }]
        : []),
      ...(isDecorEnabled() && this.decor.topPendingParcel
        ? [{ kind: 'parcel' as const, point: DOOR_PARCEL.stand, parcelId: this.decor.topPendingParcel.id, label: getActiveSeason() === 'winter' ? '暖冬快递 · 拆开看看' : '圣诞快递 · 拆开看看' }]
        : []),
      ...(this.fixtureImages.annivCake
        ? [{ kind: 'cake' as const, point: ANNIV180_CAKE_TABLE.stand, label: '180天大蛋糕 · 许个愿' }]
        : []),
      { kind: 'sofa', seat: 0, point: HOME_LAYOUT.standPoints[0], label: '沙发 · 坐一会儿' },
      { kind: 'sofa', seat: 1, point: HOME_LAYOUT.standPoints[1], label: '沙发 · 坐一会儿' },
      { kind: 'door', point: HOME_LAYOUT.door, label: '回到小岛' },
    ]
    this.interaction = !this.blocked() && !this.decor.isDecorating && this.pose === 'walking'
      ? options.filter(item => distance(this.player, item.point) < (item.kind === 'calendar' || item.kind === 'study' ? 24 : 28)).sort((a, b) => distance(this.player, a.point) - distance(this.player, b.point))[0] ?? null : null
    const label = this.interaction?.label ?? null
    if (force || label !== this.lastLabel) { this.lastLabel = label; eventBus.emit('INTERACTION_CHANGED', { label }) }
    this.prompt.setVisible(!!this.interaction)
    if (this.interaction) {
      this.promptText.setText(`${label} · E / 轻点`)
      const width = this.promptText.width + 20
      this.promptBg.clear().fillStyle(0x8a5a38).fillRoundedRect(-width / 2 - 1, -19, width + 2, 38, 3)
        .fillStyle(0xfdf6e9).fillRoundedRect(-width / 2, -18, width, 36, 3).fillTriangle(-4, 18, 4, 18, 0, 23)
      const y = this.interaction.kind === 'fireplace' ? 45 : this.interaction.kind === 'tv' ? 35 : this.interaction.kind === 'calendar' || this.interaction.kind === 'study' ? 32 : this.interaction.kind === 'sofa' ? 140 : this.interaction.point.y - 34
      // 短竖屏的回岛按钮占据顶部 70–114px；提示底板须完整留在它下方。
      const { width: viewWidth, height: viewHeight } = this.scale.gameSize
      const safeY = viewWidth <= 600 ? this.cameraCenter.y + (166 - viewHeight / 2) / this.cameras.main.zoom : -Infinity
      this.prompt.setPosition(this.interaction.point.x, Math.max(y, safeY))
    }
    const near = !this.blocked() && this.pose === 'walking' && distance(this.player, HOME_LAYOUT.tv) < 28
    const nearSofa = !this.blocked() && this.pose === 'walking' && HOME_LAYOUT.standPoints.some(point => distance(this.player, point) < 28)
    if (near !== this.nearTV || nearSofa !== this.nearSofa) { this.nearTV = near; this.nearSofa = nearSofa; this.publish() }
  }

  private readClock(): void {
    const now = new Date(), hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
    const override = new URLSearchParams(window.location.search).get('phase')
    const previews = { day: 12, dawn: 6.5, dusk: 18, night: 22 }
    this.hour = override && override in previews ? previews[override as keyof typeof previews] : hour
    this.phase = this.hour < 5.5 || this.hour >= 20 ? 'night' : this.hour < 8 ? 'dawn' : this.hour < 16.5 ? 'day' : 'dusk'
    // 地板大纹理每五分钟刷新一次；火焰和电视只刷新各自的小纹理。
    const key = Math.floor(this.hour * 12)
    if (key !== this.backdropKey) { this.backdropKey = key; paintInteriorBackdrop(this, this.hour) }
    eventBus.emit('DAY_TICK', { time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, phase: this.phase })
    eventBus.emit('AUDIO_CONTEXT', { scene: 'interior', phase: this.phase, night: nightWeight(this.hour) })
  }

  private drawTV(): void { paintInteriorTV(this, this.channel, this.program.read(performance.now()), this.reducedMotion.matches, this.television) }
  private drawPlayer(moving = false): void {
    if (!this.player) return
    const facing = this.facing === 'front' ? 'down' : this.facing === 'back' ? 'up' : this.flip ? 'left' : 'right'
    this.player.setTexture(characterAtlasKey(this.identity.outfit), this.pose === 'seated' ? `${this.identity.character}-sit-up` : actorFrame(this.identity.character, facing, moving && !this.reducedMotion.matches, this.walkClock))
      .setFlipX(false).setDepth(this.pose === 'seated' ? 200 : this.player.y)
    this.shadow?.setPosition(this.player.x, this.player.y - 1).setVisible(this.pose !== 'seated')
  }

  private viewFocus(): Point {
    const { width, height } = this.scale.gameSize
    const zoom = this.cameras.main.zoom, visible = width / zoom
    // 短竖屏行走时为底部摇杆/互动按钮留出空间，门口人物不能藏在按钮后。
    const landscape = width > height && height <= 500
    const compact = width <= 600 || landscape || HOME_LAYOUT.height * zoom > height - 220
    const desiredFootY = this.pose === 'seated' ? Math.min(height * .60, height - 210)
      : Math.min(height * .64, height - (landscape && width > 700 ? 130 : 190))
    const y = landscape && this.pose === 'seated' ? Math.min(120, HOME_LAYOUT.tvScreen.y - (84 - height / 2) / zoom)
      : compact ? Math.max(120, this.player.y - (desiredFootY - height / 2) / zoom) : 120
    if (visible >= HOME_LAYOUT.width) return { x: 160, y }
    const x = this.pose === 'seated' ? 165 : Phaser.Math.Clamp(this.player.x, visible / 2, HOME_LAYOUT.width - visible / 2)
    return { x, y }
  }

  private fitView(): void {
    this.clearInput()
    const { width, height } = this.scale.gameSize
    const zoom = worldZoom(width, height)
    this.cameras.main.setZoom(zoom)
    this.prompt?.setScale(screenTextScale(zoom))
    this.cameraCenter = this.viewFocus(); this.cameras.main.centerOn(this.cameraCenter.x, this.cameraCenter.y)
  }

  update(_time: number, delta: number): void {
    if (!this.player?.active || this.disposed) return
    this.elapsed += delta
    let dx = 0, dy = 0, moving = false
    if (!this.blocked() && !this.decor.isDecorating && this.pose !== 'seated' && !this.seatTween) {
      if (!inUI(document.activeElement)) {
        dx = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown)
        dy = Number(this.keys.S.isDown || this.keys.DOWN.isDown) - Number(this.keys.W.isDown || this.keys.UP.isDown)
      }
      if (!dx && !dy) { dx = this.moveInput.x; dy = this.moveInput.y }
      if (dx || dy) this.cancelAction()
      else if (this.path.length) {
        const next = this.path[0], d = distance(this.player, next), step = Math.min(80, delta) / 1000 * 58
        if (d <= step) {
          this.player.setPosition(next.x, next.y); this.path.shift()
          if (!this.path.length) { const action = this.arrival; this.arrival = undefined; this.destination.setVisible(false); action?.() }
        } else { dx = next.x - this.player.x; dy = next.y - this.player.y }
      }
      const length = Math.hypot(dx, dy)
      if (length) {
        const step = Math.min(80, delta) / 1000 * 58, next = { x: this.player.x + dx / length * step, y: this.player.y + dy / length * step }
        if (homeSegmentClear(HOME_LAYOUT, this.player, next)) { this.player.setPosition(next.x, next.y); moving = true }
        else if (homeSegmentClear(HOME_LAYOUT, this.player, { x: next.x, y: this.player.y })) { this.player.x = next.x; moving = true }
        else if (homeSegmentClear(HOME_LAYOUT, this.player, { x: this.player.x, y: next.y })) { this.player.y = next.y; moving = true }
        else if (this.path.length) this.cancelAction()
        const cur: Facing = this.facing === 'front' ? 'down' : this.facing === 'back' ? 'up' : this.flip ? 'left' : 'right'
        const nextFacing = pickFacing(cur, dx, dy)
        this.facing = nextFacing === 'down' ? 'front' : nextFacing === 'up' ? 'back' : 'side'
        this.flip = nextFacing === 'left'
      }
    }
    const animateWalk = moving || !!this.seatTween
    if (animateWalk) this.walkClock += Math.min(50, delta)
    else this.walkClock = 0
    this.drawPlayer(animateWalk); this.updatePrompt()
    if (this.pose !== 'seated') {
      this.room?.sendPosition(this.player.x, this.player.y, this.currentFacing(), animateWalk)
    }
    this.remoteWalkLayer?.update(Math.min(50, delta))
    const target = this.viewFocus(), amount = this.reducedMotion.matches ? 1 : Math.min(1, delta / 180)
    this.cameraCenter.x += (target.x - this.cameraCenter.x) * amount; this.cameraCenter.y += (target.y - this.cameraCenter.y) * amount
    this.cameras.main.centerOn(this.cameraCenter.x, this.cameraCenter.y)
    const boosted = !this.reducedMotion.matches && this.elapsed < this.fireBoostUntil
    const frame = this.reducedMotion.matches ? 0 : Math.floor(this.elapsed / (boosted ? 150 : 200)) % 4
    this.fire.setTexture(HOME_ATLAS, `fire-${frame}-day`)
    if (this.fixtureImages.annivCake) {
      const cakeKey = !this.reducedMotion.matches && Math.floor(this.elapsed / 340) % 2 === 1
        ? HOME_PROP_KEYS.anniv180Cake1
        : HOME_PROP_KEYS.anniv180Cake0
      if (this.fixtureImages.annivCake.texture.key !== cakeKey) {
        this.fixtureImages.annivCake.setTexture(cakeKey)
      }
    }
    this.lighting.update({
      night: interiorNight(this.hour),
      elapsed: this.elapsed,
      boosted,
      tvOn: this.television,
      tvChannel: this.channel,
      reducedMotion: this.reducedMotion.matches,
    })
    this.decor.updateLighting(interiorNight(this.hour), this.elapsed, this.reducedMotion.matches)
    if (this.windowSnow && isWinterSeason()) {
      this.windowSnow.update(this.elapsed, delta, this.reducedMotion.matches)
    }
    this.clockTimer += delta; this.tvTimer += delta
    if (this.clockTimer >= 1000) { this.clockTimer = 0; this.readClock(); this.publish() }
    if (this.tvTimer >= 160 && !this.tvTween) { this.tvTimer = 0; if (this.television) this.drawTV() }
  }
}
