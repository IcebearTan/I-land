import Phaser from 'phaser'
import { homeRoute, homeWalkable, type Point } from '../../interior/navigation'
import { worldZoom } from '../../visual/layout'
import { CHARACTER_ORIGIN, actorFrame, characterAtlasKey, type Facing } from '../../visual/artV2'
import { isWinterSeason, onSeasonChange } from '../../visual/season'
import { PIXEL_FONT_FAMILY, SCREEN_BODY_PX, screenTextScale } from '../../visual/screenText'
import { eventBus, type GameEvents, type IslandIdentity, type LighthouseSignal, type SeasideState } from '../EventBus'
import {
  createSeasideArt,
  createSeasideEffects,
  paintSeaside,
  seasideLayout,
  seasideActorPosition,
  SEASIDE_BACKDROP,
  type SeasideEffectsController,
} from '../art/seaside'
import {
  clampSeasidePoint,
  findNearbySeasideInteraction,
  hitSeasideObject,
  nearestSeasideStand,
  seasideGeometry,
  type SeasideInteraction,
} from '../art/seasideNavigation'
import { LocalSceneryClock, type SceneryClock } from '../../seaside/clock'
import { RoomClient } from '../rooms/SeasideClient'
import type { MemberPosUpdate } from '../rooms/SharedRoomClient'
import { SharedSceneryClock } from '../../seaside/roomClock'
import type { RoomAccount, RoomMember, RoomSnapshot, RoomTiming, RoomView } from '../../seaside/types'

interface ActorVisual {
  member: RoomMember
  image: Phaser.GameObjects.Image
  arriving: boolean
  generation: number
  tween?: Phaser.Tweens.Tween
}

const WALK_SPEED = 74
const MOVE_KEY_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
const PICNIC_NOTES = [
  '捧起一杯温热的海风红茶，咸咸的风吹过耳边。',
  '野餐篮里躺着刚烤好的黄油曲奇和两张小纸巾。',
  '海浪拍岸的节拍很慢，坐下来喝口热茶刚刚好。',
] as const
const SHORE_NOTES = [
  '浪花轻轻漫过湿润的细沙，带来远方灯塔的微光。',
  '海风里有一点清凉的潮气，今晚的海面很安静。',
] as const
const SHELL_NOTES = [
  '沙滩上躺着一枚暖橘色的小海星，被海水冲得亮晶晶的。',
  '粉白色的贝壳边沾着细沙，贴近能听见小小的海风声。',
] as const
const LANTERN_NOTES = [
  '暖黄的黄铜马灯轻轻摇曳，把观海露台照得柔柔的。',
  '灯芯跳着安静的小火苗，替海风里的两个人留一盏暖光。',
] as const

const isUiTarget = (target: EventTarget | null) =>
  typeof HTMLElement !== 'undefined' &&
  target instanceof HTMLElement &&
  Boolean(target.closest('button,input,textarea,select,a,[contenteditable],[role="button"]'))

function facingToward(from: Point, to: Point, fallback: Facing): Facing {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.hypot(dx, dy) < 1) return fallback
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}

/** 房间事实来自服务器；景色、入座、依靠与沙滩自由漫步交互由独立 canvas 统一呈现。 */
export class SeasideScene extends Phaser.Scene {
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private clock!: Pick<SceneryClock, 'read'>
  private sharedClock!: SharedSceneryClock
  private room?: RoomClient
  private connection: RoomView = { state: 'joining', pending: false }
  private members: RoomMember[] = []
  private actors = new Map<RoomAccount, ActorVisual>()
  private snapshot?: RoomSnapshot
  private backdrop!: Phaser.GameObjects.Image
  private effects?: SeasideEffectsController
  private destination?: Phaser.GameObjects.Graphics
  private prompt?: Phaser.GameObjects.Container
  private promptBg?: Phaser.GameObjects.Graphics
  private promptText?: Phaser.GameObjects.Text
  private roamShadow?: Phaser.GameObjects.Ellipse
  private lighthouseHex = '#ffd98a'
  private panelOpen = false
  private travelling = false
  private disposed = false
  private resumingConnection = false
  private lifetime = 0
  private width = 0
  private height = 0
  private elapsed = 0
  private paintTimer = 0
  private stateTimer = 0
  private visualHour = 0
  private resetBlend?: { from: number; at: number }
  private notice?: { text: string; until: number }
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  // 自由漫步状态（仅在本地角色为 standing 时生效，不破坏服务器房间事实）
  private pressedKeys = new Set<string>()
  private moveInput = { x: 0, y: 0 }
  private roamPos: Point | null = null
  private roamed = false
  private roamFacing: Facing = 'up'
  private walkClock = 0
  private hopTimer = 0
  private path: Point[] = []
  private arrivalAction?: () => void
  private afterStand?: () => void
  private standRequested = false
  private nearby: SeasideInteraction | null = null
  private lastPromptLabel: string | null = null
  private flavorStep = 0
  private remoteRoam: { nx: number; ny: number; x: number; y: number; targetX: number; targetY: number; facing: Facing; moving: boolean; walkClock: number; lastMoveAt: number } | null = null

  constructor() { super('Seaside') }

  init(identity: IslandIdentity): void {
    this.lifetime++
    this.identity = { ...identity }
    this.clock = new LocalSceneryClock(Date.now(), performance.now())
    this.sharedClock = new SharedSceneryClock()
    this.members = []; this.actors = new Map(); this.snapshot = undefined
    this.connection = { state: 'joining', pending: false }
    this.panelOpen = false; this.travelling = false; this.disposed = false; this.resumingConnection = false
    this.elapsed = 0; this.paintTimer = 0; this.stateTimer = 0
    this.resetBlend = undefined; this.notice = undefined
    this.effects = undefined
    this.destination = undefined; this.prompt = undefined; this.promptBg = undefined
    this.promptText = undefined; this.roamShadow = undefined
    this.pressedKeys.clear(); this.moveInput = { x: 0, y: 0 }
    this.roamPos = null; this.roamed = false; this.roamFacing = 'up'
    this.walkClock = 0; this.hopTimer = 0; this.path = []
    this.arrivalAction = undefined; this.afterStand = undefined; this.standRequested = false
    this.nearby = null; this.lastPromptLabel = null; this.flavorStep = 0
    this.visualHour = this.clock.read(performance.now()).hour
  }

  create(): void {
    const lifetime = this.lifetime
    createSeasideArt(this); this.fit()
    this.backdrop = this.add.image(0, 0, SEASIDE_BACKDROP).setOrigin(0).setCrop(0, 0, this.width, this.height)
    this.effects = typeof createSeasideEffects === 'function' ? createSeasideEffects(this) : undefined
    this.initRoamOverlays()
    this.paint(true)
    const lighthouseAbort = typeof AbortController === 'function' ? new AbortController() : undefined
    if (typeof fetch === 'function' && window.location?.origin) {
      fetch('/api/lighthouse', { credentials: 'include', signal: lighthouseAbort?.signal })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          const color = data?.signal?.color
          if (typeof color === 'string' && lifetime === this.lifetime && !this.disposed) {
            this.lighthouseHex = color
            this.paint(true)
          }
        })
        .catch(() => {})
    }
    this.room = new RoomClient({ account: this.account(), onStatus: view => {
      if (lifetime !== this.lifetime || this.disposed || this.travelling) return
      this.connection = view
      // accept() 紧接着交出此包的校时戳；不能先推进旧时钟，再拿更早的戳校时。
      if (view.state === 'connected' && view.snapshot && view.snapshot !== this.snapshot) return
      if (view.state !== 'connected') {
        if (view.state === 'away' || view.state === 'reconnecting') this.resumingConnection = true
        this.clearActors()
        this.resetRoamState()
      }
      this.paint(); this.publish(); this.updateNearbyPrompt(true)
    }, onSnapshot: (snapshot, timing) => { if (lifetime === this.lifetime) this.receive(snapshot, timing) },
    onMemberPos: pos => { if (lifetime === this.lifetime && !this.disposed && !this.travelling) this.applyRemotePos(pos) } })

    const onAction = ({ action }: GameEvents['SEASIDE_ACTION']) => {
      if (!this.canAct() || this.pose() === 'arriving') return
      this.cancelPath()
      this.afterStand = undefined
      this.standRequested = false
      const pose = action === 'stand' ? 'standing' : action === 'lean' ? 'leaning' : 'seated'
      void this.room?.setPose(pose)
    }
    const onClock = (request: GameEvents['SEASIDE_CLOCK_REQUEST']) => { if (this.canAct()) void this.room?.setClock(request) }
    const retry = () => { if (!this.panelOpen && !this.travelling && !this.disposed) this.room?.retry() }
    const onOpen = () => {
      this.panelOpen = true
      this.clearMoveInputs()
      this.cancelPath()
      this.input.keyboard!.resetKeys(); this.input.keyboard!.enabled = false; this.input.keyboard!.disableGlobalCapture()
      this.updateNearbyPrompt(true)
    }
    const onClose = () => {
      this.panelOpen = false
      this.clearMoveInputs()
      this.input.keyboard!.enabled = true
      this.updateNearbyPrompt(true)
    }
    const onIdentity = (identity: IslandIdentity) => { this.identity = { ...identity }; this.publish() }
    const onLighthouse = (signal: LighthouseSignal) => {
      if (signal.color && !this.disposed) { this.lighthouseHex = signal.color; this.paint(true) }
    }
    const onScene = ({ scene, transitioning }: { scene: string; transitioning: boolean }) => {
      if (scene !== 'seaside' || !transitioning) return
      this.travelling = true; this.clearMoveInputs(); this.cancelPath(); this.stopAnimations(); this.input.keyboard!.resetKeys()
      this.room?.dispose()
      this.updateNearbyPrompt(true)
    }
    const onMotion = () => {
      if (this.travelling || this.disposed) return
      if (this.reducedMotion.matches) { this.stopAnimations(); this.actors.forEach(actor => { actor.arriving = false; this.place(actor) }) }
      this.paint(); this.publish()
    }
    const onMove = (val: { x: number; y: number }) => {
      if (!this.canAct() || this.pose() === 'arriving') return
      const x = Number.isFinite(val.x) ? Math.max(-1, Math.min(1, val.x)) : 0
      const y = Number.isFinite(val.y) ? Math.max(-1, Math.min(1, val.y)) : 0
      this.moveInput = { x, y }
      if (x || y) {
        this.cancelPath()
        if (this.pose() !== 'standing') this.requestStandUp()
      }
    }
    const onInteract = () => this.tryInteract()
    const onInteractionReq = () => { if (!this.disposed) this.updateNearbyPrompt(true) }

    const keys = this.input.keyboard!.addKeys('E,SPACE,ESC', false) as Record<string, Phaser.Input.Keyboard.Key>
    this.input.keyboard!.enabled = true; this.input.keyboard!.disableGlobalCapture()
    const onKeyDown = (event: KeyboardEvent) => {
      if (this.panelOpen || this.travelling) return
      if (isUiTarget(event.target)) return
      if (MOVE_KEY_CODES.has(event.code)) {
        this.pressedKeys.add(event.code)
        this.cancelPath()
        if (this.canAct() && this.pose() !== 'standing' && this.pose() !== 'arriving') {
          this.requestStandUp()
        }
        return
      }
      if (event.repeat) return
      if (event.code === 'Escape') eventBus.emit('TRAVEL_REQUEST', { from: 'seaside', to: 'island' })
      if (event.code === 'Space' || event.code === 'KeyE') this.tryInteract()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      this.pressedKeys.delete(event.code)
    }
    const onPointerDown = (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (!this.canAct() || this.pose() === 'arriving' || objects.length) return
      const cam = this.cameras.main as Phaser.Cameras.Scene2D.Camera & { getWorldPoint?: (x: number, y: number) => Point }
      if (typeof cam.getWorldPoint !== 'function') return
      const wp = cam.getWorldPoint(pointer.x, pointer.y)
      const me = this.selfActor()
      if (!me) return
      const companion = this.members.find(m => m.account !== this.account())
      const companionSeated = Boolean(companion && companion.pose !== 'standing')
      const from = this.currentSelfPos(me)
      const hit = hitSeasideObject(this.width, this.height, wp, from, me.member.seat, this.pose(), companionSeated)
      if (hit) {
        if (hit.kind === 'seat' && this.pose() !== 'standing') {
          this.executeInteraction(hit)
          return
        }
        if (this.pose() !== 'standing') {
          this.requestStandUp(() => this.walkToInteraction(hit))
        } else {
          this.walkToInteraction(hit)
        }
        return
      }
      const target = clampSeasidePoint(this.width, this.height, wp)
      const geom = seasideGeometry(this.width, this.height)
      if (!homeWalkable(geom, target.x, target.y)) return
      if (this.pose() !== 'standing') {
        this.requestStandUp(() => this.goTo(target))
      } else {
        this.goTo(target)
      }
    }
    const onBlur = () => { this.clearMoveInputs(); this.input.keyboard!.resetKeys() }
    const onVisibility = () => { if (typeof document !== 'undefined' && document.hidden) this.clearMoveInputs() }
    const requestState = () => this.publish()

    eventBus.on('SEASIDE_ACTION', onAction); eventBus.on('SEASIDE_CLOCK_REQUEST', onClock)
    eventBus.on('SEASIDE_RECONNECT', retry); eventBus.on('SEASIDE_REQUEST_STATE', requestState)
    eventBus.on('IDENTITY_CHANGED', onIdentity); eventBus.on('PANEL_OPENED', onOpen)
    eventBus.on('PANEL_CLOSED', onClose); eventBus.on('SCENE_CHANGED', onScene)
    eventBus.on('LIGHTHOUSE_UPDATED', onLighthouse)
    eventBus.on('MOVE_INPUT', onMove); eventBus.on('INTERACT', onInteract)
    eventBus.on('INTERACTION_REQUEST_STATE', onInteractionReq)
    this.input.keyboard!.on('keydown', onKeyDown)
    this.input.keyboard!.on('keyup', onKeyUp)
    if (typeof this.input.on === 'function') this.input.on('pointerdown', onPointerDown)
    this.game.events.on('blur', onBlur)
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
    this.scale.on('resize', this.resize, this); this.reducedMotion.addEventListener('change', onMotion)
    const offSeason = onSeasonChange(() => {
      if (this.disposed) return
      this.roamShadow?.setFillStyle(isWinterSeason() ? 0x6486ac : 0x3b2c20, 0.28)
      this.paint(true)
    })

    const cleanup = () => {
      if (this.disposed) return
      this.disposed = true; this.lifetime++; lighthouseAbort?.abort(); this.room?.dispose(); this.room = undefined; this.clearActors()
      offSeason()
      this.clearMoveInputs(); this.cancelPath(); this.resetRoamState()
      this.effects?.destroy(); this.effects = undefined
      eventBus.off('SEASIDE_ACTION', onAction); eventBus.off('SEASIDE_CLOCK_REQUEST', onClock)
      eventBus.off('SEASIDE_RECONNECT', retry); eventBus.off('SEASIDE_REQUEST_STATE', requestState)
      eventBus.off('IDENTITY_CHANGED', onIdentity); eventBus.off('PANEL_OPENED', onOpen)
      eventBus.off('PANEL_CLOSED', onClose); eventBus.off('SCENE_CHANGED', onScene)
      eventBus.off('LIGHTHOUSE_UPDATED', onLighthouse)
      eventBus.off('MOVE_INPUT', onMove); eventBus.off('INTERACT', onInteract)
      eventBus.off('INTERACTION_REQUEST_STATE', onInteractionReq)
      eventBus.emit('INTERACTION_CHANGED', { label: null })
      this.input.keyboard!.off('keydown', onKeyDown)
      this.input.keyboard!.off('keyup', onKeyUp)
      if (typeof this.input.off === 'function') this.input.off('pointerdown', onPointerDown)
      this.input.keyboard!.resetKeys(); this.input.keyboard!.disableGlobalCapture()
      Object.values(keys).forEach(key => this.input.keyboard!.removeKey(key, true, true))
      this.game.events.off('blur', onBlur)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
      this.scale.off('resize', this.resize, this)
      this.reducedMotion.removeEventListener('change', onMotion)
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup); this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    if (!this.reducedMotion.matches) this.cameras.main.fadeIn(350)
    this.publish(); this.updateNearbyPrompt(true)
    eventBus.emit('SCENE_READY', { scene: 'seaside', identity: this.identity }); this.room.start()
  }

  private initRoamOverlays(): void {
    const add = this.add as Phaser.GameObjects.GameObjectFactory & Record<string, unknown>
    if (typeof add.graphics !== 'function' || typeof add.text !== 'function' || typeof add.container !== 'function') return
    this.destination = this.add.graphics().setDepth(5).setVisible(false)
    this.destination.lineStyle(1, 0xfdf6e9, 0.92).strokeEllipse(0, 0, 12, 5)
    if (typeof add.ellipse === 'function') {
      this.roamShadow = this.add.ellipse(0, 0, 12, 4, isWinterSeason() ? 0x6486ac : 0x3b2c20, 0.28).setDepth(9).setVisible(false)
    }
    this.promptBg = this.add.graphics()
    this.promptText = this.add
      .text(0, 0, '', { fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_BODY_PX, color: '#3b2117', resolution: 3 })
      .setOrigin(0.5)
    const promptZone = typeof add.zone === 'function'
      ? this.add.zone(0, 0, 148, 34).setInteractive({ useHandCursor: true })
      : null
    if (promptZone) {
      promptZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation()
        this.tryInteract()
      })
    }
    const children: Phaser.GameObjects.GameObject[] = [this.promptBg, this.promptText]
    if (promptZone) children.push(promptZone)
    this.prompt = this.add.container(0, 0, children).setDepth(60).setVisible(false)
  }

  private account(): RoomAccount { return this.identity.account ?? this.identity.character }
  private selfActor(): ActorVisual | undefined { return this.actors.get(this.account()) }
  private pose(): SeasideState['pose'] {
    const actor = this.selfActor()
    return actor?.arriving ? 'arriving' : actor?.member.pose ?? 'standing'
  }
  private canAct(): boolean {
    return !this.disposed && !this.panelOpen && !this.travelling && this.connection.state === 'connected'
      && !this.connection.pending && this.members.some(member => member.account === this.account())
  }
  private clearMoveInputs(): void { this.pressedKeys.clear(); this.moveInput = { x: 0, y: 0 } }
  private cancelPath(): void { this.path = []; this.arrivalAction = undefined; this.destination?.setVisible(false) }
  private resetRoamState(): void {
    this.roamPos = null; this.roamed = false; this.roamFacing = 'up'; this.walkClock = 0; this.hopTimer = 0
    this.afterStand = undefined; this.standRequested = false; this.nearby = null
    this.roamShadow?.setVisible(false); this.prompt?.setVisible(false); this.destination?.setVisible(false)
  }

  private currentSelfPos(actor: ActorVisual): Point {
    return this.roamPos ? { ...this.roamPos } : { x: actor.image.x, y: actor.image.y }
  }

  private requestStandUp(after?: () => void): void {
    if (after) this.afterStand = after
    if (this.standRequested || !this.canAct()) return
    this.standRequested = true
    void this.room?.setPose('standing').then(ok => {
      if (!ok) { this.standRequested = false; this.afterStand = undefined }
    })
  }

  private goTo(target: Point, onArrive?: () => void): void {
    const actor = this.selfActor()
    if (!actor || actor.member.pose !== 'standing') return
    this.cancelPath()
    const from = this.currentSelfPos(actor)
    const geom = seasideGeometry(this.width, this.height)
    const safeFrom = homeWalkable(geom, from.x, from.y) ? from : nearestSeasideStand(this.width, this.height, from, [from])
    const route = homeRoute(geom, safeFrom, target)
    if (!route) {
      if (onArrive && Math.hypot(target.x - from.x, target.y - from.y) < 28) onArrive()
      return
    }
    this.roamPos = { ...safeFrom }
    this.path = route
    this.arrivalAction = onArrive
    this.destination?.setPosition(target.x, target.y).setVisible(true)
  }

  private walkToInteraction(hit: SeasideInteraction): void {
    const actor = this.selfActor()
    if (!actor) return
    const from = this.currentSelfPos(actor)
    const run = () => this.executeInteraction(hit)
    if (Math.hypot(hit.point.x - from.x, hit.point.y - from.y) <= 12) {
      this.cancelPath()
      run()
      return
    }
    this.goTo(hit.point, run)
  }

  private tryInteract(): void {
    if (!this.canAct() || this.pose() === 'arriving') return
    if (this.pose() !== 'standing') {
      void this.room?.setPose('standing')
      return
    }
    this.updateNearbyPrompt()
    if (this.nearby) this.executeInteraction(this.nearby)
  }

  private flashNotice(text: string): void {
    this.notice = { text, until: performance.now() + 4500 }
    this.publish()
  }

  private executeInteraction(item: SeasideInteraction): void {
    if (!this.canAct() || this.pose() === 'arriving') return
    this.cancelPath()
    const actor = this.selfActor()
    if (actor && this.roamPos) {
      this.roamFacing = facingToward(this.roamPos, item.point, this.roamFacing)
    }
    if (item.kind === 'seat') {
      if (this.pose() === 'leaning') {
        void this.room?.setPose('seated')
      } else if (this.pose() === 'seated') {
        const companion = this.members.find(m => m.account !== this.account())
        const nextPose = companion && companion.pose !== 'standing' ? 'leaning' : 'standing'
        void this.room?.setPose(nextPose)
      } else {
        void this.room?.setPose('seated')
      }
      return
    }
    if (item.kind === 'lantern') {
      this.hopTimer = 0.35
      this.flashNotice(LANTERN_NOTES[this.flavorStep++ % LANTERN_NOTES.length])
      return
    }
    if (item.kind === 'picnic') {
      this.hopTimer = 0.4
      const companion = this.members.find(m => m.account !== this.account())
      const msg = companion
        ? `给${companion.display}和自己各倒了一杯热红茶，海风很温柔。`
        : PICNIC_NOTES[this.flavorStep++ % PICNIC_NOTES.length]
      this.flashNotice(msg)
      return
    }
    if (item.kind === 'shore') {
      this.roamFacing = 'up'
      this.flashNotice(SHORE_NOTES[this.flavorStep++ % SHORE_NOTES.length])
      return
    }
    if (item.kind === 'shell') {
      this.hopTimer = 0.35
      this.flashNotice(SHELL_NOTES[this.flavorStep++ % SHELL_NOTES.length])
      return
    }
    if (item.kind === 'exit') {
      eventBus.emit('TRAVEL_REQUEST', { from: 'seaside', to: 'island' })
    }
  }

  private receive(snapshot: RoomSnapshot, timing: RoomTiming): void {
    if (this.disposed || this.travelling) return
    const previous = this.snapshot, mono = performance.now()
    const result = this.sharedClock.update(snapshot, timing)
    this.clock = this.sharedClock
    const hour = this.clock.read(mono).hour
    const distance = ((hour - this.visualHour + 36) % 24) - 12
    if (!this.reducedMotion.matches && ((result.reset && previous) || (!previous && Math.abs(distance) > .15))) this.resetBlend = { from: this.visualHour, at: mono }
    if (previous && previous.clock.version !== snapshot.clock.version && snapshot.clock.changed_by !== this.account()) {
      const name = snapshot.members.find(member => member.account === snapshot.clock.changed_by)?.display ?? '对方'
      this.notice = { text: `${name}调整了景色时间，我们看同一片海。`, until: mono + 6000 }
    }
    const previousMembers = this.members
    this.snapshot = snapshot; this.members = snapshot.members.map(member => ({ ...member }))
    const present = new Set(this.members.map(member => member.account))
    for (const [account, actor] of this.actors) if (!present.has(account)) {
      this.stopActor(actor); actor.image.destroy(); this.actors.delete(account)
      if (account !== this.account()) this.remoteRoam = null
    }

    const resuming = this.resumingConnection
    this.resumingConnection = false
    let triggerAfterStand: (() => void) | undefined
    for (const member of this.members) {
      let actor = this.actors.get(member.account)
      const isSelf = member.account === this.account()
      const oldPose = actor?.member.pose, oldSeat = actor?.member.seat
      const companionChanged = previousMembers.find(other => other.account !== member.account)?.pose !== this.members.find(other => other.account !== member.account)?.pose
      if (!actor) {
        const layout = seasideLayout(this.width, this.height)
        const companion = this.members.find(other => other.account !== member.account)
        const spawn = member.pose === 'standing' || resuming || member.pose === 'leaning'
          ? seasideActorPosition(this.width, this.height, member.seat, member.pose, companion?.pose)
          : { x: layout.seats[member.seat] + 22, y: layout.seatY + 46 }
        actor = { member, arriving: false, generation: 0, image: this.add.image(spawn.x, spawn.y, characterAtlasKey(member.outfit ?? (isSelf ? this.identity.outfit : undefined)), actorFrame(member.sprite, 'up')).setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y).setDepth(10 + member.seat) }
        this.actors.set(member.account, actor)
        if (member.pose === 'seated' && !resuming && !this.reducedMotion.matches) { this.arrive(actor, 1400); continue }
      }
      actor.member = member
      if (isSelf && member.pose !== 'standing') {
        this.cancelPath()
        this.roamPos = null; this.roamed = false; this.roamFacing = 'up'; this.standRequested = false; this.afterStand = undefined
        this.roamShadow?.setVisible(false)
      }
      if (isSelf && member.pose === 'standing' && oldPose !== 'standing') {
        const standPos = seasideActorPosition(this.width, this.height, member.seat, 'standing')
        this.roamPos = { ...standPos }
        this.roamed = false
        this.roamFacing = 'up'
        this.standRequested = false
        if (this.afterStand) { triggerAfterStand = this.afterStand; this.afterStand = undefined }
      }
      if (!isSelf && member.pose !== 'standing') this.remoteRoam = null
      if (!isSelf && member.pose === 'standing' && typeof member.x === 'number' && typeof member.y === 'number') {
        const pt = this.denormalizeSeasidePos(member.x, member.y, member.seat)
        if (!this.remoteRoam) {
          this.remoteRoam = { nx: member.x, ny: member.y, x: pt.x, y: pt.y, targetX: pt.x, targetY: pt.y, facing: member.facing ?? 'up', moving: Boolean(member.moving), walkClock: 0, lastMoveAt: performance.now() }
          actor.image.setPosition(pt.x, pt.y)
        } else {
          this.remoteRoam.nx = member.x; this.remoteRoam.ny = member.y; this.remoteRoam.targetX = pt.x; this.remoteRoam.targetY = pt.y
          if (member.facing) this.remoteRoam.facing = member.facing
        }
      }
      if (oldPose !== member.pose || oldSeat !== member.seat || (member.pose === 'leaning' && companionChanged)) {
        if (oldPose === 'standing' && member.pose === 'seated' && !this.reducedMotion.matches) this.arrive(actor, 500)
        else { this.stopActor(actor); actor.arriving = false; this.place(actor, oldPose !== undefined) }
      } else if (!actor.arriving && !actor.tween?.isPlaying()) {
        const isRemoteRoam = !isSelf && member.pose === 'standing' && this.remoteRoam !== null
        if (!(isSelf && member.pose === 'standing' && this.roamed) && !isRemoteRoam) this.place(actor)
      }
    }
    for (const actor of this.actors.values()) {
      const isSelfRoaming = actor.member.account === this.account() && actor.member.pose === 'standing' && this.roamed
      const isRemoteRoaming = actor.member.account !== this.account() && actor.member.pose === 'standing' && this.remoteRoam !== null
      if (!actor.arriving && !actor.tween?.isPlaying() && !isSelfRoaming && !isRemoteRoaming) this.place(actor)
    }
    if (triggerAfterStand) {
      const self = this.selfActor()
      if (self) { this.stopActor(self); this.place(self, false) }
      triggerAfterStand()
    }
    this.paint(); this.publish(); this.updateNearbyPrompt(true)
  }

  private stopActor(actor: ActorVisual): void { actor.generation++; actor.tween?.stop(); actor.tween = undefined }
  private stopAnimations(): void { this.actors.forEach(actor => this.stopActor(actor)) }
  private clearActors(): void { this.stopAnimations(); this.actors.forEach(actor => actor.image.destroy()); this.actors.clear(); this.members = []; this.remoteRoam = null }

  private normalizeSeasidePos(pos: Point): { x: number; y: number } {
    const geom = seasideGeometry(this.width, this.height)
    const nx = Phaser.Math.Clamp((pos.x - geom.walkable.x) / Math.max(1, geom.walkable.w), 0, 1)
    const ny = Phaser.Math.Clamp((pos.y - geom.walkable.y) / Math.max(1, geom.walkable.h), 0, 1)
    return { x: nx * 1000, y: ny * 1000 }
  }

  private denormalizeSeasidePos(rx: number, ry: number, seat: 0 | 1): Point {
    const geom = seasideGeometry(this.width, this.height)
    const raw = {
      x: geom.walkable.x + Phaser.Math.Clamp(rx / 1000, 0, 1) * geom.walkable.w,
      y: geom.walkable.y + Phaser.Math.Clamp(ry / 1000, 0, 1) * geom.walkable.h,
    }
    return nearestSeasideStand(this.width, this.height, raw, [raw, seasideActorPosition(this.width, this.height, seat, 'standing')])
  }

  private applyRemotePos(pos: MemberPosUpdate): void {
    if (pos.account === this.account()) return
    const actor = this.actors.get(pos.account)
    if (!actor || actor.member.pose !== 'standing') return
    const pt = this.denormalizeSeasidePos(pos.x, pos.y, actor.member.seat)
    const now = performance.now()
    if (!this.remoteRoam) {
      this.remoteRoam = { nx: pos.x, ny: pos.y, x: actor.image.x, y: actor.image.y, targetX: pt.x, targetY: pt.y, facing: pos.facing, moving: pos.moving, walkClock: 0, lastMoveAt: now }
    } else {
      this.remoteRoam.nx = pos.x; this.remoteRoam.ny = pos.y
      this.remoteRoam.targetX = pt.x; this.remoteRoam.targetY = pt.y
      this.remoteRoam.facing = pos.facing; this.remoteRoam.moving = pos.moving; this.remoteRoam.lastMoveAt = now
    }
  }

  private stepRemoteRoam(clampedMs: number): void {
    if (!this.remoteRoam) return
    const comp = this.members.find(m => m.account !== this.account())
    if (!comp || comp.pose !== 'standing') { this.remoteRoam = null; return }
    const actor = this.actors.get(comp.account)
    if (!actor || actor.arriving || actor.tween?.isPlaying()) return
    const dx = this.remoteRoam.targetX - this.remoteRoam.x
    const dy = this.remoteRoam.targetY - this.remoteRoam.y
    const dist = Math.hypot(dx, dy)
    const lerp = this.reducedMotion.matches ? 1 : 1 - Math.exp(-clampedMs / 75)
    if (dist > 0.35) {
      this.remoteRoam.x += dx * lerp
      this.remoteRoam.y += dy * lerp
    } else {
      this.remoteRoam.x = this.remoteRoam.targetX
      this.remoteRoam.y = this.remoteRoam.targetY
    }
    const walking = !this.reducedMotion.matches && (dist > 0.7 || (this.remoteRoam.moving && performance.now() - this.remoteRoam.lastMoveAt < 350))
    this.remoteRoam.walkClock = walking ? this.remoteRoam.walkClock + clampedMs : 0
    actor.image
      .setTexture(characterAtlasKey(comp.outfit), actorFrame(comp.sprite, this.remoteRoam.facing, walking, this.remoteRoam.walkClock))
      .setPosition(this.remoteRoam.x, this.remoteRoam.y)
      .setDepth(10 + Math.round(this.remoteRoam.y / 12))
  }

  private fit(): void {
    const { width, height } = this.scale.gameSize
    const zoom = worldZoom(width, height)
    this.width = Math.max(1, Math.ceil(width / zoom)); this.height = Math.max(1, Math.ceil(height / zoom))
    this.cameras.main.setZoom(zoom).centerOn(this.width / 2, this.height / 2)
  }
  private resize(): void {
    this.stopAnimations(); this.fit()
    this.actors.forEach(actor => {
      actor.arriving = false
      if (actor.member.account === this.account() && actor.member.pose === 'standing' && this.roamed && this.roamPos) {
        const clamped = nearestSeasideStand(this.width, this.height, this.roamPos, [this.roamPos, seasideActorPosition(this.width, this.height, actor.member.seat, 'standing')])
        this.roamPos = clamped
        actor.image.setPosition(clamped.x, clamped.y)
      } else if (actor.member.account !== this.account() && actor.member.pose === 'standing' && this.remoteRoam) {
        const pt = this.denormalizeSeasidePos(this.remoteRoam.nx, this.remoteRoam.ny, actor.member.seat)
        this.remoteRoam.x = pt.x; this.remoteRoam.y = pt.y; this.remoteRoam.targetX = pt.x; this.remoteRoam.targetY = pt.y
        actor.image.setPosition(pt.x, pt.y)
      } else {
        this.place(actor)
      }
    })
    this.paint(true); this.backdrop.setCrop(0, 0, this.width, this.height); this.publish(); this.updateNearbyPrompt(true)
  }
  private place(actor: ActorVisual, animate = false): void {
    const companion = this.members.find(member => member.account !== actor.member.account)
    const { x, y } = seasideActorPosition(this.width, this.height, actor.member.seat, actor.member.pose, companion?.pose)
    if (actor.member.account === this.account() && actor.member.pose === 'standing') {
      this.roamPos = { x, y }
      this.roamFacing = 'up'
    }
    const atlas = characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined))
    const texture = actor.member.pose === 'leaning' ? `${actor.member.sprite}-lean-${actor.member.seat === 0 ? 'right' : 'left'}-1` : actor.member.pose === 'seated' ? `${actor.member.sprite}-sit-up` : actorFrame(actor.member.sprite, 'up')
    if (animate && !this.reducedMotion.matches) {
      const generation = actor.generation
      actor.image.setTexture(atlas, actor.member.pose === 'leaning' ? texture.replace(/-1$/, '-0') : texture)
      actor.tween = this.tweens.add({ targets: actor.image, x, y, duration: 420, ease: 'Sine.easeInOut', onComplete: () => {
        if (generation !== actor.generation || this.disposed || this.travelling || this.actors.get(actor.member.account) !== actor) return
        actor.tween = undefined; actor.image.setTexture(atlas, texture)
      } })
    } else actor.image.setPosition(x, y).setTexture(atlas, texture)
  }
  private arrive(actor: ActorVisual, duration: number): void {
    this.stopActor(actor); actor.arriving = true
    const generation = actor.generation
    const { x, y } = seasideActorPosition(this.width, this.height, actor.member.seat, 'standing')
    actor.tween = this.tweens.add({ targets: actor.image, x, y, duration, ease: 'Sine.easeInOut', onComplete: () => {
      if (generation !== actor.generation || this.disposed || this.travelling || this.actors.get(actor.member.account) !== actor) return
      actor.tween = undefined; actor.arriving = false; this.place(actor); this.publish()
    } })
  }

  private stepRoaming(dt: number): void {
    const actor = this.selfActor()
    if (!actor || actor.arriving || actor.member.pose !== 'standing' || !this.canAct()) {
      this.roamShadow?.setVisible(false)
      return
    }
    if (actor.tween?.isPlaying()) return
    const pos = this.roamPos ?? { x: actor.image.x, y: actor.image.y }
    this.roamPos = pos
    const geom = seasideGeometry(this.width, this.height)

    const kx = (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0)
      - (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0)
    const ky = (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0)
      - (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0)
    let vx = kx || this.moveInput.x
    let vy = ky || this.moveInput.y

    if (vx || vy) {
      this.cancelPath()
      const mag = Math.hypot(vx, vy)
      if (mag > 1) { vx /= mag; vy /= mag }
      const nx = pos.x + vx * WALK_SPEED * dt
      const ny = pos.y + vy * WALK_SPEED * dt
      let moved = false
      if (homeWalkable(geom, nx, ny)) {
        pos.x = nx; pos.y = ny; moved = true
      } else {
        if (vx && homeWalkable(geom, nx, pos.y)) { pos.x = nx; moved = true }
        if (vy && homeWalkable(geom, pos.x, ny)) { pos.y = ny; moved = true }
      }
      this.roamFacing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'
      const selfAtlas = characterAtlasKey(actor.member.outfit ?? this.identity.outfit)
      if (moved) {
        this.roamed = true
        this.walkClock += dt
        actor.image.setTexture(selfAtlas, actorFrame(actor.member.sprite, this.roamFacing, !this.reducedMotion.matches, this.walkClock * 1000))
      } else {
        actor.image.setTexture(selfAtlas, actorFrame(actor.member.sprite, this.roamFacing))
      }
    } else if (this.path.length > 0) {
      const next = this.path[0]
      const dx = next.x - pos.x
      const dy = next.y - pos.y
      const dist = Math.hypot(dx, dy)
      const step = WALK_SPEED * 1.12 * dt
      if (dist <= step + 0.8) {
        pos.x = next.x; pos.y = next.y; this.roamed = true
        this.path.shift()
        if (this.path.length === 0) {
          this.destination?.setVisible(false)
          const done = this.arrivalAction
          this.arrivalAction = undefined
          done?.()
        }
      } else {
        pos.x += (dx / dist) * step
        pos.y += (dy / dist) * step
        this.roamed = true
        this.roamFacing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
        this.walkClock += dt
        actor.image.setTexture(characterAtlasKey(actor.member.outfit ?? this.identity.outfit), actorFrame(actor.member.sprite, this.roamFacing, !this.reducedMotion.matches, this.walkClock * 1000))
      }
    } else if (this.roamed) {
      actor.image.setTexture(characterAtlasKey(actor.member.outfit ?? this.identity.outfit), actorFrame(actor.member.sprite, this.roamFacing))
    }

    let hop = 0
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - dt)
      hop = this.reducedMotion.matches ? 0 : Math.sin((this.hopTimer / 0.35) * Math.PI) * 3
    }
    if (this.roamed || hop > 0) {
      actor.image.setPosition(pos.x, pos.y - hop).setDepth(10 + Math.round(pos.y / 12))
    }
    this.roamShadow?.setPosition(pos.x, pos.y - 1).setVisible(true)
    const norm = this.normalizeSeasidePos(pos)
    const isMoving = Math.hypot(vx, vy) > 0.05 || this.path.length > 0
    this.room?.sendPosition(norm.x, norm.y, this.roamFacing, isMoving)
  }

  private updateNearbyPrompt(force = false): void {
    const actor = this.selfActor()
    const canRoam = Boolean(actor && !actor.arriving && actor.member.pose === 'standing' && this.canAct())
    const next = canRoam && actor
      ? findNearbySeasideInteraction(this.width, this.height, this.currentSelfPos(actor), actor.member.seat)
      : null
    this.nearby = next
    const label = next ? next.label : null
    if (force || label !== this.lastPromptLabel) {
      this.lastPromptLabel = label
      eventBus.emit('INTERACTION_CHANGED', { label })
    }
    if (!this.prompt || !this.promptBg || !this.promptText) return
    if (!next) {
      this.prompt.setVisible(false)
      return
    }
    this.promptText.setText(`[E] ${next.label}`)
    const scale = screenTextScale(this.cameras.main.zoom || 1)
    this.promptText.setScale(scale)
    const w = Math.max(48, this.promptText.displayWidth + 10)
    const h = Math.max(13, this.promptText.displayHeight + 5)
    this.promptBg.clear()
    this.promptBg.fillStyle(0x3b2117, 0.35).fillRect(-w / 2 + 1, -h / 2 + 1, w, h)
    this.promptBg.fillStyle(0xfdf6e9, 0.97).fillRect(-w / 2, -h / 2, w, h)
    this.promptBg.lineStyle(1, 0x6e4529, 1).strokeRect(-w / 2, -h / 2, w, h)
    const bob = this.reducedMotion.matches ? 0 : Math.sin(this.elapsed * 0.004) * 1.1
    this.prompt.setPosition(
      Math.max(42, Math.min(this.width - 42, next.promptX)),
      Math.max(36, next.promptY + bob),
    ).setVisible(true)
  }

  private anyLeaning(): boolean { return this.members.some(member => member.pose === 'leaning') }

  private resolveVisualHour(): number {
    const search = typeof window !== 'undefined' && window.location?.search
      ? new URLSearchParams(window.location.search)
      : null
    const hourParam = search?.get('hour')
    if (hourParam !== null && hourParam !== undefined && hourParam !== '') {
      const parsed = Number(hourParam)
      if (Number.isFinite(parsed)) {
        const previewHour = ((parsed % 24) + 24) % 24
        this.visualHour = previewHour
        return previewHour
      }
    }
    const phaseParam = search?.get('phase') ?? null
    if (phaseParam === 'day' || phaseParam === 'dawn' || phaseParam === 'dusk' || phaseParam === 'night') {
      const previewHour = { day: 12, dawn: 6.5, dusk: 18, night: 22 }[phaseParam]
      this.visualHour = previewHour
      return previewHour
    }
    const mono = performance.now(), clock = this.clock.read(mono)
    let hour = clock.hour
    if (this.resetBlend && !this.reducedMotion.matches) {
      const t = Math.min(1, (mono - this.resetBlend.at) / 1800)
      const distance = ((clock.hour - this.resetBlend.from + 36) % 24) - 12
      hour = (this.resetBlend.from + distance * (.5 - .5 * Math.cos(Math.PI * t)) + 24) % 24
      if (t === 1) this.resetBlend = undefined
    }
    this.visualHour = hour
    return hour
  }

  private syncEffects(force = false): void {
    this.effects?.update({
      width: this.width,
      height: this.height,
      hour: this.visualHour,
      elapsed: this.reducedMotion.matches ? 0 : this.elapsed,
      lighthouseHex: this.lighthouseHex,
      leaning: this.anyLeaning(),
      reducedMotion: this.reducedMotion.matches,
      force,
    })
  }

  private paint(forceEffects = false): void {
    this.resolveVisualHour()
    paintSeaside(this, this.width, this.height, this.visualHour, this.reducedMotion.matches ? 0 : this.elapsed,
      this.members.map(member => ({ character: member.sprite, seat: member.seat, pose: member.pose })), this.lighthouseHex)
    this.syncEffects(forceEffects)
  }
  private publish(): void {
    if (this.disposed) return
    const clock = this.clock.read(performance.now())
    eventBus.emit('SEASIDE_STATE', { pose: this.pose(), clock, connection: { state: this.connection.state, pending: this.connection.pending, message: this.connection.message },
      members: this.members.map(member => ({ ...member })), companion: this.members.find(member => member.account !== this.account()),
      notice: this.notice && this.notice.until > performance.now() ? this.notice.text : undefined })
    eventBus.emit('AUDIO_CONTEXT', { scene: 'seaside', night: clock.night, phase: clock.phase })
  }
  update(_time: number, delta: number): void {
    const clampedMs = Math.min(delta, 100)
    this.elapsed += clampedMs
    const dt = clampedMs / 1000
    for (const actor of this.actors.values()) if (actor.arriving && !this.reducedMotion.matches) actor.image.setTexture(characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined)), actorFrame(actor.member.sprite, 'up', true, this.elapsed))
    this.stepRoaming(dt)
    this.stepRemoteRoam(clampedMs)
    this.updateNearbyPrompt()
    this.paintTimer += delta; this.stateTimer += delta
    const paintInterval = this.reducedMotion.matches ? 3000 : this.resetBlend ? 60 : 500
    if (this.paintTimer > paintInterval) { this.paintTimer = 0; this.paint() }
    else if (this.effects) { this.resolveVisualHour(); this.syncEffects() }
    if (this.stateTimer > 500) { this.stateTimer = 0; this.publish() }
  }
}
