import Phaser from 'phaser'
import { nightWeight } from '../../audio/types'
import { homeRoute, homeWalkable, type Point } from '../../interior/navigation'
import { CHARACTER_ORIGIN, actorFrame, characterAtlasKey, type Facing } from '../../visual/artV2'
import { isDecorEnabled, onSeasonChange } from '../../visual/season'
import { PIXEL_FONT_FAMILY, SCREEN_BODY_PX, SCREEN_LABEL_PX, screenTextScale } from '../../visual/screenText'
import { eventBus, type GameEvents, type IslandIdentity, type LighthouseSignal, type Phase } from '../EventBus'
import { InteriorDecorRenderer } from '../art/interiorDecor'
import {
  createStudyArt,
  STUDY_CORE,
  STUDY_H,
  STUDY_LAYOUT,
  STUDY_MOBILE_FOCUS,
  STUDY_ROOM_KEY,
  STUDY_W,
  studyDesktopConsoleWidth,
  StudyLighting,
  studyNightFactor,
  StudyPropsLayer,
} from '../art/study'
import {
  STUDY_GEOMETRY,
  clampStudyPoint,
  findNearbyStudyInteraction,
  hitStudyObject,
  studySeatIndex,
  studySeatStand,
  type StudyInteraction,
} from '../art/studyNavigation'
import { StudySpeechBubbles, type StudySpeechPayload } from '../art/studySpeechBubble'
import { StudyRoomClient, type StudyRoomView } from '../../study/StudyRoomClient'
import type { MemberPosUpdate } from '../rooms/SharedRoomClient'
import type {
  StudyAccount,
  StudyAudioMode,
  StudyMember,
  StudyNudgeEvent,
  StudyPhase,
  StudySnapshot,
  StudyTimer,
} from '../../study/types'

const IDLE_TIMER = (account: StudyAccount): StudyTimer => ({
  account,
  phase: 'idle',
  focus_minutes: 25,
  break_minutes: 5,
  started_at_ms: 0,
  ends_at_ms: 0,
  goal_text: '',
  synced_with: '',
  version: 0,
})

const WALK_SPEED = 74
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
const BOOKSHELF_NOTES = [
  '书架里夹着一张手绘小岛地图，角落画着两个小人。',
  '轻轻拨动黄铜地球仪，书柜散发出淡淡的松木与纸页香。',
  '精装笔记本里记录着最近每一次并肩自习的小目标。',
] as const
const TEA_NOTES = [
  '端起桌边还冒着微热气的热茶，轻轻抿了一口。',
  '橡木桌上的陶瓷杯还温着，歇一两分钟再继续刚刚好。',
] as const

const inUI = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  Boolean(target.closest('button, input, textarea, select, a, [contenteditable="true"], [role="button"]'))

function facingToward(from: Point, to: Point, fallback: Facing): Facing {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.hypot(dx, dy) < 1) return fallback
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}

/** 二楼星光阁楼书房：320×304 精致箱庭、自由漫步与近身家具交互、WebGL 昼夜光影与双人轻语。 */
export class StudyScene extends Phaser.Scene {
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private room?: StudyRoomClient
  private connection: StudyRoomView = { state: 'joining', pending: false }
  private members: StudyMember[] = []
  private timers: { bear: StudyTimer; her: StudyTimer } = { bear: IDLE_TIMER('bear'), her: IDLE_TIMER('her') }
  private latestMessageId = 0
  private lastNudge: StudyNudgeEvent | null = null
  private serverOffsetMs = 0
  private lastSnapshotEpoch = ''
  private lastSnapshotRevision = -1
  private lastTimerVersionSum = 0
  private audioMode: StudyAudioMode = 'whitenoise'
  private lighthouseHex = '#ffd98a'
  private propsLayer!: StudyPropsLayer
  private decor!: InteriorDecorRenderer
  private lighting!: StudyLighting
  private speechBubbles!: StudySpeechBubbles
  private actors = new Map<StudyAccount, Phaser.GameObjects.Image>()
  private goalTags = new Map<StudyAccount, Phaser.GameObjects.Text>()
  private actorShadow!: Phaser.GameObjects.Ellipse
  private partnerShadow!: Phaser.GameObjects.Ellipse
  private partnerPos: { x: number; y: number; targetX: number; targetY: number; facing: Facing; moving: boolean; walkClock: number; lastMoveAt: number } | null = null
  private destination!: Phaser.GameObjects.Graphics
  private prompt!: Phaser.GameObjects.Container
  private promptBg!: Phaser.GameObjects.Graphics
  private promptText!: Phaser.GameObjects.Text
  // 阁楼本地自由漫步与入座状态
  private localPose: 'walking' | 'seated' = 'walking'
  private actorPos: Point = { x: 124, y: 212 }
  private actorFacing: Facing = 'up'
  private pressedKeys = new Set<string>()
  private moveInput = { x: 0, y: 0 }
  private path: Point[] = []
  private arrivalAction?: () => void
  private walkClock = 0
  private hopTimer = 0
  private nearby: StudyInteraction | null = null
  private lastPromptLabel: string | null = null
  private prevMyPhase: StudyPhase | null = null
  private initializedPose = false
  private flavorStep = 0
  private mobileCamY = 136
  private compactView = false
  private panelOpen = false
  private elapsed = 0
  private beat = 0
  private beatTimer = 0
  private clockTimer = 0
  private dirty = true
  private travelling = false
  private disposed = false
  private lifetime = 0
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor() { super('Study') }

  init(identity?: IslandIdentity): void {
    this.lifetime++
    this.identity = identity ? { ...identity } : { character: 'bear', display: '小熊' }
    this.members = []
    this.timers = { bear: IDLE_TIMER('bear'), her: IDLE_TIMER('her') }
    this.latestMessageId = 0
    this.lastNudge = null
    this.serverOffsetMs = 0
    this.lastSnapshotEpoch = ''
    this.lastSnapshotRevision = -1
    this.lastTimerVersionSum = 0
    this.connection = { state: 'joining', pending: false }
    this.localPose = 'walking'
    this.actorPos = studySeatStand(this.account())
    this.actorFacing = 'up'
    this.pressedKeys.clear()
    this.moveInput = { x: 0, y: 0 }
    this.path = []
    this.arrivalAction = undefined
    this.walkClock = 0
    this.hopTimer = 0
    this.nearby = null
    this.lastPromptLabel = null
    this.prevMyPhase = null
    this.initializedPose = false
    this.flavorStep = 0
    this.mobileCamY = 148
    this.panelOpen = false
    this.elapsed = 0
    this.beat = 0; this.beatTimer = 0; this.clockTimer = 0
    this.dirty = true; this.travelling = false; this.disposed = false
  }

  create(): void {
    const lifetime = this.lifetime
    this.cameras.main.setBackgroundColor('#2a1b14')
    createStudyArt(this)

    this.add.image(0, 0, STUDY_ROOM_KEY).setOrigin(0).setDepth(0)
    this.propsLayer = new StudyPropsLayer(this)
    this.decor = new InteriorDecorRenderer(this, 'study', (fixtures) => {
      this.propsLayer.applyFixtures(fixtures)
      this.dirty = true
      this.paintScene()
    })

    this.destination = this.add.graphics().setDepth(17).setVisible(false)
    this.destination.lineStyle(1, 0xfdf6e9, 0.92).strokeEllipse(0, 0, 12, 5)
    this.actorShadow = this.add.ellipse(this.actorPos.x, this.actorPos.y - 1, 12, 4, 0x3b2117, 0.28).setDepth(18).setVisible(true)
    this.partnerShadow = this.add.ellipse(0, 0, 12, 4, 0x3b2117, 0.28).setDepth(18).setVisible(false)
    this.partnerPos = null

    this.promptBg = this.add.graphics()
    this.promptText = this.add
      .text(0, 0, '', { fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_BODY_PX, color: '#3b2117', resolution: 3 })
      .setOrigin(0.5)
    const promptZone = this.add.zone(0, 0, 150, 34).setInteractive({ useHandCursor: true })
    promptZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation()
      this.tryInteract()
    })
    this.prompt = this.add.container(0, 0, [this.promptBg, this.promptText, promptZone]).setDepth(52).setVisible(false)

    this.lighting = new StudyLighting(this)
    this.speechBubbles = new StudySpeechBubbles(this, () => {
      if (!this.disposed) this.dirty = true
    })

    this.fitViewport()
    this.paintScene(true)

    const abort = new AbortController()
    fetch('/api/lighthouse', { credentials: 'include', signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const col = data?.signal?.color
        if (typeof col === 'string' && !this.disposed) {
          this.lighthouseHex = col
          this.dirty = true
        }
      })
      .catch(() => {})

    this.room = new StudyRoomClient({
      account: this.account(),
      initialPosition: () => {
        const myAcc = this.account()
        if (this.localPose === 'seated') {
          return { x: STUDY_LAYOUT.seats[studySeatIndex(myAcc)], y: STUDY_LAYOUT.actorY, facing: 'up' }
        }
        return { x: this.actorPos.x, y: this.actorPos.y, facing: this.actorFacing }
      },
      onStatus: (view) => {
        if (lifetime !== this.lifetime || this.disposed || this.travelling) return
        this.connection = view
        if (view.state === 'expired') eventBus.emit('SESSION_EXPIRED', {})
        if (view.state === 'away' || view.state === 'taken-over' || view.state === 'expired' || view.state === 'error') {
          this.members = []
          this.partnerPos = null
          this.partnerShadow?.setVisible(false)
          this.dirty = true
        }
        this.publish()
      },
      onSnapshot: (snapshot) => {
        if (lifetime === this.lifetime) this.applySnapshot(snapshot)
      },
      onMemberPos: (pos) => {
        if (lifetime === this.lifetime && !this.disposed && !this.travelling) this.applyPartnerPos(pos)
      },
    })

    this.input.keyboard!.enabled = true
    this.input.keyboard!.disableGlobalCapture()

    const onPointerDown = (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (this.blocked() || objects.length) return
      const cam = this.cameras.main
      if (pointer.x < cam.x || pointer.x > cam.x + cam.width || pointer.y < cam.y || pointer.y > cam.y + cam.height) return
      const wp = cam.getWorldPoint(pointer.x, pointer.y)
      if (this.decor.isDecorating) {
        this.decor.onPointerDown(wp.x, wp.y)
        return
      }
      const hit = hitStudyObject(wp, this.actorPos, this.account(), this.localPose, this.isTogether())
      if (hit) {
        if (hit.kind === 'seat' && this.localPose === 'seated') {
          this.standUp()
          return
        }
        if (this.localPose === 'seated') this.standUp(false)
        this.walkToInteraction(hit)
        return
      }
      const clamped = clampStudyPoint(wp)
      if (!homeWalkable(STUDY_GEOMETRY, clamped.x, clamped.y)) return
      if (this.localPose === 'seated') this.standUp(false)
      this.goTo(clamped)
    }

    const onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (this.blocked() || !this.decor.isDecorating) return
      const cam = this.cameras.main
      const wp = cam.getWorldPoint(pointer.x, pointer.y)
      this.decor.onPointerMove(wp.x, wp.y)
    }

    const onDecorateStart = (payload: GameEvents['INTERIOR_DECORATE_START']) => {
      if (this.disposed || this.travelling || payload.scene !== 'study') return
      this.clearMoveInputs()
      this.cancelPath()
      this.decor.startDecorate(payload.inventory, payload.placements, payload.initialItem, payload.fixtures, payload.otherUsed)
      this.fitViewport()
      this.updateNearbyPrompt(true)
    }

    const onDecorateCmd = (cmd: GameEvents['INTERIOR_DECORATE_CMD']) => {
      if (this.disposed || !this.decor.isDecorating) return
      const wasDecorating = this.decor.isDecorating
      this.decor.handleCommand(cmd)
      if (wasDecorating !== this.decor.isDecorating) this.fitViewport()
      this.updateNearbyPrompt(true)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.blocked() || inUI(e.target) || inUI(document.activeElement)) return
      if (this.decor.isDecorating) {
        if (e.repeat) return
        if (e.code === 'Escape') this.decor.handleCommand({ action: 'cancel' })
        else if (e.code === 'KeyF') this.decor.handleCommand({ action: 'flip' })
        else if (e.code === 'Backspace' || e.code === 'Delete') this.decor.handleCommand({ action: 'remove-selected' })
        return
      }
      if (MOVE_KEYS.has(e.code)) {
        this.pressedKeys.add(e.code)
        this.cancelPath()
        if (this.localPose === 'seated') this.standUp(false)
        return
      }
      if (e.repeat) return
      if (e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault()
        this.tryInteract()
      } else if (e.code === 'Escape') {
        eventBus.emit('TRAVEL_REQUEST', { from: 'study', to: 'interior' })
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      this.pressedKeys.delete(e.code)
    }
    const onBlur = () => this.clearMoveInputs()
    const onVisibility = () => { if (document.hidden) this.clearMoveInputs() }

    const onMove = (val: { x: number; y: number }) => {
      if (this.blocked()) return
      const x = Number.isFinite(val.x) ? Phaser.Math.Clamp(val.x, -1, 1) : 0
      const y = Number.isFinite(val.y) ? Phaser.Math.Clamp(val.y, -1, 1) : 0
      this.moveInput = { x, y }
      if (x || y) {
        this.cancelPath()
        if (this.localPose === 'seated') this.standUp(false)
      }
    }
    const onInteract = () => this.tryInteract()
    const onInteractionReq = () => { if (!this.disposed) this.updateNearbyPrompt(true) }
    const onPoseRequest = ({ action }: { action: 'sit' | 'stand' }) => {
      if (this.blocked()) return
      if (action === 'stand') this.standUp()
      else this.walkToSeatAndSit()
    }
    const onSyncSnap = (snapshot: StudySnapshot) => {
      if (!this.disposed && !this.travelling) this.applySnapshot(snapshot)
    }
    const onSpeechBubble = (payload: StudySpeechPayload) => {
      if (this.disposed || this.travelling) return
      this.syncSpeechAnchors()
      this.speechBubbles.show(payload)
      this.bounceSpeaker(payload.sender)
    }
    const onReconnect = () => {
      if (!this.disposed && !this.travelling) this.room?.retry()
    }
    const onRequestState = () => {
      this.publish()
      eventBus.emit('STUDY_POSE_CHANGED', { pose: this.localPose })
      this.updateNearbyPrompt(true)
    }
    const onAudioMode = ({ mode }: { mode: StudyAudioMode }) => {
      this.audioMode = mode
      this.emitAudioAndDay()
      this.publish()
    }
    const onLighthouse = (sig: LighthouseSignal) => {
      if (sig.color) { this.lighthouseHex = sig.color; this.dirty = true }
    }
    const onIdentity = (value: IslandIdentity) => {
      this.identity = { ...value }
      this.dirty = true
      this.publish()
    }
    const onPanelOpen = () => { this.panelOpen = true; this.clearMoveInputs(); this.cancelPath(); this.updateNearbyPrompt(true) }
    const onPanelClose = () => { this.panelOpen = false; this.clearMoveInputs(); this.updateNearbyPrompt(true) }
    const onScene = ({ scene, transitioning }: { scene: string; transitioning: boolean }) => {
      if (scene !== 'study' || !transitioning) return
      this.travelling = true
      this.clearMoveInputs()
      this.cancelPath()
      this.room?.dispose()
      this.updateNearbyPrompt(true)
    }

    this.input.on('pointerdown', onPointerDown)
    this.input.on('pointermove', onPointerMove)
    this.input.keyboard!.on('keydown', onKeyDown)
    this.input.keyboard!.on('keyup', onKeyUp)
    this.game.events.on('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)

    eventBus.on('STUDY_SYNC_SNAPSHOT', onSyncSnap)
    eventBus.on('STUDY_SPEECH_BUBBLE', onSpeechBubble)
    eventBus.on('STUDY_RECONNECT', onReconnect)
    eventBus.on('STUDY_REQUEST_STATE', onRequestState)
    eventBus.on('STUDY_AUDIO_MODE', onAudioMode)
    eventBus.on('STUDY_POSE_REQUEST', onPoseRequest)
    eventBus.on('LIGHTHOUSE_UPDATED', onLighthouse)
    eventBus.on('IDENTITY_CHANGED', onIdentity)
    eventBus.on('PANEL_OPENED', onPanelOpen)
    eventBus.on('PANEL_CLOSED', onPanelClose)
    eventBus.on('SCENE_CHANGED', onScene)
    eventBus.on('MOVE_INPUT', onMove)
    eventBus.on('INTERACT', onInteract)
    eventBus.on('INTERACTION_REQUEST_STATE', onInteractionReq)
    eventBus.on('INTERIOR_DECORATE_START', onDecorateStart)
    eventBus.on('INTERIOR_DECORATE_CMD', onDecorateCmd)
    this.scale.on('resize', this.onResize, this)
    const offSeason = onSeasonChange(() => {
      if (!this.disposed) this.dirty = true
    })

    const cleanup = () => {
      if (this.disposed) return
      this.disposed = true; this.lifetime++
      offSeason()
      abort.abort()
      this.clearMoveInputs(); this.cancelPath()
      this.room?.dispose(); this.room = undefined
      this.decor?.destroy()
      this.propsLayer?.destroy()
      this.speechBubbles?.destroy()
      this.actors.forEach((img) => img.destroy()); this.actors.clear()
      this.goalTags.forEach((txt) => txt.destroy()); this.goalTags.clear()
      this.input.off('pointerdown', onPointerDown)
      this.input.off('pointermove', onPointerMove)
      this.input.keyboard?.off('keydown', onKeyDown)
      this.input.keyboard?.off('keyup', onKeyUp)
      this.game.events.off('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      eventBus.off('STUDY_SYNC_SNAPSHOT', onSyncSnap)
      eventBus.off('STUDY_SPEECH_BUBBLE', onSpeechBubble)
      eventBus.off('STUDY_RECONNECT', onReconnect)
      eventBus.off('STUDY_REQUEST_STATE', onRequestState)
      eventBus.off('STUDY_AUDIO_MODE', onAudioMode)
      eventBus.off('STUDY_POSE_REQUEST', onPoseRequest)
      eventBus.off('LIGHTHOUSE_UPDATED', onLighthouse)
      eventBus.off('IDENTITY_CHANGED', onIdentity)
      eventBus.off('PANEL_OPENED', onPanelOpen)
      eventBus.off('PANEL_CLOSED', onPanelClose)
      eventBus.off('SCENE_CHANGED', onScene)
      eventBus.off('MOVE_INPUT', onMove)
      eventBus.off('INTERACT', onInteract)
      eventBus.off('INTERACTION_REQUEST_STATE', onInteractionReq)
      eventBus.off('INTERIOR_DECORATE_START', onDecorateStart)
      eventBus.off('INTERIOR_DECORATE_CMD', onDecorateCmd)
      eventBus.emit('INTERACTION_CHANGED', { label: null })
      this.scale.off('resize', this.onResize, this)
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)

    this.emitAudioAndDay()
    this.publish()
    eventBus.emit('STUDY_POSE_CHANGED', { pose: this.localPose })
    this.updateNearbyPrompt(true)
    if (!this.reducedMotion.matches) this.cameras.main.fadeIn(260)
    eventBus.emit('SCENE_READY', { scene: 'study', identity: { ...this.identity } })
    this.room.start()
  }

  private account(): StudyAccount {
    return this.identity.account ?? this.identity.character
  }

  private blocked(): boolean {
    return this.disposed || this.travelling || this.panelOpen
  }

  private isTogether(): boolean {
    const present = new Set(this.members.map((m) => m.account))
    return present.has('bear') && present.has('her')
  }

  private clearMoveInputs(): void {
    this.pressedKeys.clear()
    this.moveInput = { x: 0, y: 0 }
  }

  private cancelPath(): void {
    this.path = []
    this.arrivalAction = undefined
    this.destination?.setVisible(false)
  }

  private setLocalPose(next: 'walking' | 'seated'): void {
    if (this.localPose === next) return
    this.localPose = next
    this.dirty = true
    eventBus.emit('STUDY_POSE_CHANGED', { pose: next })
    this.updateNearbyPrompt(true)
  }

  private standUp(announce = true): void {
    this.cancelPath()
    this.actorPos = studySeatStand(this.account())
    this.actorFacing = 'down'
    this.setLocalPose('walking')
    this.paintScene()
    if (announce) {
      eventBus.emit('STUDY_INTERACTION_NOTICE', { text: '起身活动一下，可以在阁楼里随处走走看看。' })
    }
  }

  private sitDown(): void {
    this.cancelPath()
    this.actorFacing = 'up'
    this.setLocalPose('seated')
    this.paintScene()
  }

  private walkToSeatAndSit(): void {
    if (this.localPose === 'seated') return
    const stand = studySeatStand(this.account())
    if (Math.hypot(stand.x - this.actorPos.x, stand.y - this.actorPos.y) <= 12) {
      this.sitDown()
      return
    }
    this.goTo(stand, () => this.sitDown())
  }

  private goTo(target: Point, onArrive?: () => void): void {
    this.cancelPath()
    const route = homeRoute(STUDY_GEOMETRY, this.actorPos, target)
    if (!route) {
      if (onArrive && Math.hypot(target.x - this.actorPos.x, target.y - this.actorPos.y) < 28) onArrive()
      return
    }
    this.path = route
    this.arrivalAction = onArrive
    this.destination.setPosition(target.x, target.y).setVisible(true)
  }

  private walkToInteraction(hit: StudyInteraction): void {
    const run = () => this.executeInteraction(hit)
    if (Math.hypot(hit.point.x - this.actorPos.x, hit.point.y - this.actorPos.y) <= 12) {
      this.cancelPath()
      run()
      return
    }
    this.goTo(hit.point, run)
  }

  private tryInteract(): void {
    if (this.blocked()) return
    if (this.localPose === 'seated') {
      this.standUp()
      return
    }
    this.updateNearbyPrompt()
    if (this.nearby) this.executeInteraction(this.nearby)
  }

  private executeInteraction(item: StudyInteraction): void {
    if (this.blocked()) return
    this.cancelPath()
    this.actorFacing = facingToward(this.actorPos, item.point, this.actorFacing)
    if (item.kind === 'seat') {
      if (this.localPose === 'seated') this.standUp()
      else this.sitDown()
      return
    }
    if (item.kind === 'bookshelf') {
      this.actorFacing = 'up'
      this.hopTimer = 0.35
      eventBus.emit('STUDY_INTERACTION_NOTICE', {
        text: BOOKSHELF_NOTES[this.flavorStep++ % BOOKSHELF_NOTES.length],
      })
      return
    }
    if (item.kind === 'window') {
      this.actorFacing = 'up'
      this.hopTimer = 0.35
      const text = this.isTogether()
        ? '轻手轻脚摸了摸窗台上的小橘猫，它呼噜了两声又卷起尾巴睡着了。'
        : '推窗远眺海面，远处的灯塔正替岛上守着柔光。'
      eventBus.emit('STUDY_INTERACTION_NOTICE', { text })
      return
    }
    if (item.kind === 'clock') {
      this.actorFacing = 'up'
      const me = this.timers[this.account()]
      const phaseText = me.phase === 'focusing' || me.phase === 'stopwatch'
        ? '复古橡木挂钟滴答走着，你的专注计时正在进行中。'
        : '复古橡木挂钟滴答走着，坐回书桌就能开启一轮番茄钟。'
      eventBus.emit('STUDY_INTERACTION_NOTICE', { text: phaseText, focusTab: 'timer' })
      return
    }
    if (item.kind === 'tea') {
      this.actorFacing = 'up'
      this.hopTimer = 0.38
      const text = this.isTogether()
        ? '书桌中央的玫瑰正开着，两杯热茶都还温热。'
        : TEA_NOTES[this.flavorStep++ % TEA_NOTES.length]
      eventBus.emit('STUDY_INTERACTION_NOTICE', { text })
      return
    }
    if (item.kind === 'stairs') {
      eventBus.emit('TRAVEL_REQUEST', { from: 'study', to: 'interior' })
    }
  }

  private fitViewport(): void {
    const { width: fullW, height: fullH } = this.scale.gameSize
    const desktop = fullW > 820
    this.compactView = !desktop

    if (desktop) {
      const decorating = this.decor?.isDecorating ?? false
      const consoleW = decorating ? 0 : studyDesktopConsoleWidth(fullW)
      const viewW = Math.max(240, fullW - consoleW)
      const viewH = Math.max(200, fullH)
      const zoom = decorating
        ? Math.max(1.5, Math.min(viewW / STUDY_W, Math.max(160, viewH - 136) / STUDY_CORE.h))
        : Math.max(1.5, Math.min(Math.max(viewW / STUDY_W, viewH / STUDY_H), viewH / STUDY_CORE.h))
      this.cameras.main
        .setViewport(0, 0, viewW, viewH)
        .setZoom(zoom)
        .centerOn(STUDY_LAYOUT.cx, decorating ? 160 : 148)
      const textScale = screenTextScale(zoom)
      this.goalTags.forEach((tag) => tag.setScale(textScale))
      this.speechBubbles.setZoom(zoom, this.reducedMotion.matches)
    } else {
      const viewW = Math.max(160, fullW)
      const viewH = Math.max(120, Math.round(fullH * 0.34))
      const zoomFocus = Math.min(viewW / STUDY_MOBILE_FOCUS.w, viewH / STUDY_MOBILE_FOCUS.h)
      const zoom = Math.max(viewW / STUDY_W, zoomFocus)
      const targetY = this.localPose === 'walking' ? Math.max(134, Math.min(182, this.actorPos.y - 42)) : 126
      this.mobileCamY = targetY
      this.cameras.main
        .setViewport(0, 0, viewW, viewH)
        .setZoom(zoom)
        .centerOn(STUDY_MOBILE_FOCUS.cx, targetY)
      const textScale = screenTextScale(zoom)
      this.goalTags.forEach((tag) => tag.setScale(textScale))
      this.speechBubbles.setZoom(zoom, this.reducedMotion.matches)
    }

    this.dirty = true
  }

  private onResize(): void {
    if (this.disposed || this.travelling) return
    this.fitViewport()
    this.paintScene(true)
    this.updateNearbyPrompt(true)
  }

  private applySnapshot(snapshot: StudySnapshot): void {
    if (this.disposed || this.travelling) return
    const timerVersionSum = snapshot.timers.bear.version + snapshot.timers.her.version
    if (
      this.lastSnapshotEpoch === snapshot.epoch &&
      (snapshot.revision < this.lastSnapshotRevision || timerVersionSum < this.lastTimerVersionSum)
    ) {
      return
    }
    this.lastSnapshotEpoch = snapshot.epoch
    this.lastSnapshotRevision = snapshot.revision
    this.lastTimerVersionSum = timerVersionSum

    this.serverOffsetMs = snapshot.server_now_ms - Date.now()
    this.members = snapshot.members.map((m) => ({ ...m }))
    const partnerAcc: StudyAccount = this.account() === 'bear' ? 'her' : 'bear'
    const partnerMember = this.members.find((m) => m.account === partnerAcc)
    if (!partnerMember) {
      this.partnerPos = null
      this.partnerShadow?.setVisible(false)
    } else if (typeof partnerMember.x === 'number' && Number.isFinite(partnerMember.x) && typeof partnerMember.y === 'number' && Number.isFinite(partnerMember.y)) {
      const now = performance.now()
      if (!this.partnerPos) {
        this.partnerPos = {
          x: partnerMember.x,
          y: partnerMember.y,
          targetX: partnerMember.x,
          targetY: partnerMember.y,
          facing: partnerMember.facing ?? 'up',
          moving: Boolean(partnerMember.moving),
          walkClock: 0,
          lastMoveAt: now,
        }
      } else {
        this.partnerPos.targetX = partnerMember.x
        this.partnerPos.targetY = partnerMember.y
        if (partnerMember.facing) this.partnerPos.facing = partnerMember.facing
        this.partnerPos.moving = Boolean(partnerMember.moving)
        if (partnerMember.moving) this.partnerPos.lastMoveAt = now
      }
    }
    this.timers = { bear: { ...snapshot.timers.bear }, her: { ...snapshot.timers.her } }
    this.latestMessageId = Math.max(this.latestMessageId, snapshot.latest_message_id)
    this.lastNudge = snapshot.last_nudge
    if (isDecorEnabled()) {
      this.decor.setSnapshotData(snapshot.placements, undefined, snapshot.fixtures)
    } else {
      this.decor.setSnapshotData([], undefined, {})
    }

    const myPhase = this.timers[this.account()].phase
    const focusingNow = myPhase === 'focusing' || myPhase === 'stopwatch'
    if (!this.initializedPose) {
      this.initializedPose = true
      if (focusingNow) {
        this.localPose = 'seated'
        eventBus.emit('STUDY_POSE_CHANGED', { pose: 'seated' })
      }
    } else if (focusingNow && this.prevMyPhase !== 'focusing' && this.prevMyPhase !== 'stopwatch' && this.localPose === 'walking') {
      this.walkToSeatAndSit()
    }
    this.prevMyPhase = myPhase

    this.dirty = true
    this.paintScene()
    this.publish()
    this.updateNearbyPrompt(true)
  }

  private bounceSpeaker(account: StudyAccount): void {
    if (this.reducedMotion.matches) return
    const actor = this.actors.get(account)
    if (!actor || !actor.visible) return
    if (account === this.account() && this.localPose === 'walking') {
      this.hopTimer = 0.25
      return
    }
    this.tweens.killTweensOf(actor)
    actor.setY(STUDY_LAYOUT.actorY)
    this.tweens.add({
      targets: actor,
      y: STUDY_LAYOUT.actorY - 2,
      duration: 110,
      yoyo: true,
      ease: 'Stepped',
      easeParams: [2],
    })
  }

  private applyPartnerPos(pos: MemberPosUpdate): void {
    const partnerAcc: StudyAccount = this.account() === 'bear' ? 'her' : 'bear'
    if (pos.account !== partnerAcc) return
    const now = performance.now()
    if (!this.partnerPos) {
      this.partnerPos = {
        x: pos.x,
        y: pos.y,
        targetX: pos.x,
        targetY: pos.y,
        facing: pos.facing,
        moving: pos.moving,
        walkClock: 0,
        lastMoveAt: now,
      }
    } else {
      if (Math.hypot(pos.x - this.partnerPos.x, pos.y - this.partnerPos.y) > 96) {
        this.partnerPos.x = pos.x
        this.partnerPos.y = pos.y
      }
      this.partnerPos.targetX = pos.x
      this.partnerPos.targetY = pos.y
      this.partnerPos.facing = pos.facing
      this.partnerPos.moving = pos.moving
      this.partnerPos.lastMoveAt = now
    }
    this.dirty = true
  }

  private isPartnerWalking(partner: StudyAccount): boolean {
    if (!this.partnerPos) return false
    const sx = STUDY_LAYOUT.seats[studySeatIndex(partner)]
    return Math.hypot(this.partnerPos.x - sx, this.partnerPos.y - STUDY_LAYOUT.actorY) > 6
      || Math.hypot(this.partnerPos.targetX - sx, this.partnerPos.targetY - STUDY_LAYOUT.actorY) > 6
  }

  private syncSpeechAnchors(): void {
    const me = this.account()
    const partner: StudyAccount = me === 'bear' ? 'her' : 'bear'
    if (this.localPose === 'walking') {
      this.speechBubbles.setAnchor(me, this.actorPos.x, this.actorPos.y)
    } else {
      this.speechBubbles.setAnchor(me, STUDY_LAYOUT.seats[studySeatIndex(me)], STUDY_LAYOUT.actorY)
    }
    if (this.partnerPos && this.isPartnerWalking(partner)) {
      this.speechBubbles.setAnchor(partner, this.partnerPos.x, this.partnerPos.y)
    } else {
      this.speechBubbles.setAnchor(partner, STUDY_LAYOUT.seats[studySeatIndex(partner)], STUDY_LAYOUT.actorY)
    }
  }

  private currentHourAndPhase(): { hour: number; phase: Phase } {
    const now = new Date()
    const raw = now.getHours() + now.getMinutes() / 60
    const ov = new URLSearchParams(window.location.search).get('phase')
    const hour = ov === 'day' ? 12 : ov === 'dawn' ? 6.6 : ov === 'dusk' ? 18 : ov === 'night' ? 22 : raw
    const phase: Phase = hour < 5.5 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour < 16.5 ? 'day' : 'dusk'
    return { hour, phase }
  }

  private lampModes(presentSet: Set<StudyAccount>, night: number): ['off' | 'soft' | 'focus', 'off' | 'soft' | 'focus'] {
    return (['bear', 'her'] as const).map((acc) => {
      const phase = this.timers[acc].phase
      if (phase === 'focusing' || phase === 'stopwatch') return 'focus'
      if (presentSet.has(acc) && night > 0.25) return 'soft'
      return 'off'
    }) as ['off' | 'soft' | 'focus', 'off' | 'soft' | 'focus']
  }

  private paintScene(forceLight = false): void {
    this.dirty = false
    const { hour } = this.currentHourAndPhase()
    const night = studyNightFactor(hour)
    const presentSet = new Set(this.members.map((m) => m.account))
    presentSet.add(this.account())
    const together = this.isTogether()
    const myAcc = this.account()
    const seats = (['bear', 'her'] as const).map((acc) => ({
      account: acc,
      present: presentSet.has(acc),
      seated: acc === myAcc ? this.localPose === 'seated' : presentSet.has(acc),
      phase: this.timers[acc].phase,
      goalText: this.timers[acc].goal_text,
    })) as [
      { account: 'bear'; present: boolean; seated: boolean; phase: StudyTimer['phase']; goalText: string },
      { account: 'her'; present: boolean; seated: boolean; phase: StudyTimer['phase']; goalText: string },
    ]

    this.propsLayer.update({
      hour,
      beat: this.reducedMotion.matches ? 0 : this.beat,
      lighthouseHex: this.lighthouseHex,
      seats,
      together,
    })

    const scale = screenTextScale(this.cameras.main.zoom)
    ;(['bear', 'her'] as const).forEach((acc, idx) => {
      const present = presentSet.has(acc)
      const isSelfWalking = acc === myAcc && this.localPose === 'walking'
      const isPartnerRoam = acc !== myAcc && this.isPartnerWalking(acc)
      let actor = this.actors.get(acc)
      let tag = this.goalTags.get(acc)
      if (!present) {
        actor?.setVisible(false)
        tag?.setVisible(false)
        if (acc !== myAcc) this.partnerShadow.setVisible(false)
        return
      }
      const sx = STUDY_LAYOUT.seats[idx]
      const phase = this.timers[acc].phase
      const memberOutfit = this.members.find((m) => m.account === acc)?.outfit ?? (acc === myAcc ? this.identity.outfit : undefined)
      const atlas = characterAtlasKey(memberOutfit)
      if (!actor) {
        actor = this.add.image(sx, STUDY_LAYOUT.actorY, atlas, `${acc}-sit-up`)
          .setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
          .setDepth(12)
        this.actors.set(acc, actor)
      }
      if (isSelfWalking) {
        actor
          .setPosition(this.actorPos.x, this.actorPos.y)
          .setTexture(atlas, actorFrame(acc, this.actorFacing, false, 0))
          .setDepth(20 + Math.round(this.actorPos.y / 10))
          .setVisible(true)
        this.actorShadow.setPosition(this.actorPos.x, this.actorPos.y - 1).setVisible(true)
      } else if (isPartnerRoam && this.partnerPos) {
        const walking = !this.reducedMotion.matches && (
          Math.hypot(this.partnerPos.targetX - this.partnerPos.x, this.partnerPos.targetY - this.partnerPos.y) > 0.7 ||
          (this.partnerPos.moving && performance.now() - this.partnerPos.lastMoveAt < 350)
        )
        actor
          .setPosition(this.partnerPos.x, this.partnerPos.y)
          .setTexture(atlas, actorFrame(acc, this.partnerPos.facing, walking, this.partnerPos.walkClock))
          .setDepth(20 + Math.round(this.partnerPos.y / 10))
          .setVisible(true)
        this.partnerShadow.setPosition(this.partnerPos.x, this.partnerPos.y - 1).setVisible(true)
      } else {
        const bow = !this.reducedMotion.matches && (phase === 'focusing' || phase === 'stopwatch') && (this.beat + idx) % 3 === 0 ? 1 : 0
        actor.setPosition(sx, STUDY_LAYOUT.actorY + bow).setTexture(atlas, `${acc}-sit-up`).setDepth(12).setVisible(true)
        if (acc === myAcc) this.actorShadow.setVisible(false)
        else this.partnerShadow.setVisible(false)
      }

      const goal = this.timers[acc].goal_text.trim()
      if ((phase === 'focusing' || phase === 'stopwatch') && goal && !this.compactView && !this.speechBubbles.isShowing(acc)) {
        if (!tag) {
          tag = this.add.text(sx, STUDY_LAYOUT.actorY - 32, '', {
            fontFamily: PIXEL_FONT_FAMILY,
            fontSize: SCREEN_LABEL_PX,
            color: '#3b2117',
            backgroundColor: '#fff4da',
            padding: { x: 4, y: 2 },
            resolution: 3,
          }).setOrigin(0.5, 1).setDepth(34)
          this.goalTags.set(acc, tag)
        }
        const tx = isSelfWalking ? this.actorPos.x : isPartnerRoam && this.partnerPos ? this.partnerPos.x : sx
        const ty = isSelfWalking ? this.actorPos.y - 32 : isPartnerRoam && this.partnerPos ? this.partnerPos.y - 32 : STUDY_LAYOUT.actorY - 32
        tag.setText(goal.length > 8 ? `${goal.slice(0, 8)}…` : goal)
          .setPosition(tx, ty)
          .setScale(scale)
          .setVisible(true)
      } else {
        tag?.setVisible(false)
      }
    })

    this.syncSpeechAnchors()
    this.lighting.update({
      hour,
      night,
      elapsed: this.elapsed,
      lighthouseHex: this.lighthouseHex,
      lampModes: this.lampModes(presentSet, night),
      reducedMotion: this.reducedMotion.matches,
    }, forceLight)
  }

  private stepActor(dt: number): void {
    const myAcc = this.account()
    const actor = this.actors.get(myAcc)
    if (!actor || this.localPose !== 'walking') {
      this.actorShadow.setVisible(false)
      this.room?.sendPosition(STUDY_LAYOUT.seats[studySeatIndex(myAcc)], STUDY_LAYOUT.actorY, 'up', false)
      return
    }
    const myAtlas = characterAtlasKey(this.members.find((m) => m.account === myAcc)?.outfit ?? this.identity.outfit)
    if (this.blocked()) {
      actor.setTexture(myAtlas, actorFrame(myAcc, this.actorFacing))
      this.room?.sendPosition(this.actorPos.x, this.actorPos.y, this.actorFacing, false)
      return
    }

    const typing = inUI(document.activeElement)
    const kx = typing ? 0 : (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0)
      - (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0)
    const ky = typing ? 0 : (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0)
      - (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0)
    let vx = kx || this.moveInput.x
    let vy = ky || this.moveInput.y

    if (vx || vy) {
      this.cancelPath()
      const mag = Math.hypot(vx, vy)
      if (mag > 1) { vx /= mag; vy /= mag }
      const nx = this.actorPos.x + vx * WALK_SPEED * dt
      const ny = this.actorPos.y + vy * WALK_SPEED * dt
      let moved = false
      if (homeWalkable(STUDY_GEOMETRY, nx, ny)) {
        this.actorPos.x = nx; this.actorPos.y = ny; moved = true
      } else {
        if (vx && homeWalkable(STUDY_GEOMETRY, nx, this.actorPos.y)) { this.actorPos.x = nx; moved = true }
        if (vy && homeWalkable(STUDY_GEOMETRY, this.actorPos.x, ny)) { this.actorPos.y = ny; moved = true }
      }
      this.actorFacing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'
      if (moved) {
        this.walkClock += dt
        actor.setTexture(myAtlas, actorFrame(myAcc, this.actorFacing, !this.reducedMotion.matches, this.walkClock * 1000))
      } else {
        actor.setTexture(myAtlas, actorFrame(myAcc, this.actorFacing))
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
        actor.setTexture(myAtlas, actorFrame(myAcc, this.actorFacing, !this.reducedMotion.matches, this.walkClock * 1000))
      }
    } else {
      actor.setTexture(myAtlas, actorFrame(myAcc, this.actorFacing))
    }

    let hop = 0
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - dt)
      hop = this.reducedMotion.matches ? 0 : Math.sin((this.hopTimer / 0.35) * Math.PI) * 3
    }
    actor.setPosition(this.actorPos.x, this.actorPos.y - hop).setDepth(20 + Math.round(this.actorPos.y / 10))
    this.actorShadow.setPosition(this.actorPos.x, this.actorPos.y - 1).setVisible(true)
    const selfMoving = Math.hypot(vx, vy) > 0.05 || this.path.length > 0
    this.room?.sendPosition(this.actorPos.x, this.actorPos.y, this.actorFacing, selfMoving)
    this.syncSpeechAnchors()
    const tag = this.goalTags.get(myAcc)
    if (tag && tag.visible) tag.setPosition(this.actorPos.x, this.actorPos.y - 32)
  }

  private updateNearbyPrompt(force = false): void {
    const next = this.blocked() || this.localPose !== 'walking' || this.decor?.isDecorating
      ? null
      : findNearbyStudyInteraction(this.actorPos, this.account(), this.isTogether())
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
      Phaser.Math.Clamp(next.promptX, 46, STUDY_W - 46),
      Phaser.Math.Clamp(next.promptY + bob, 48, STUDY_H - 36),
    ).setVisible(true)
  }

  private emitAudioAndDay(): void {
    const now = new Date()
    const { hour, phase } = this.currentHourAndPhase()
    eventBus.emit('DAY_TICK', {
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      phase,
    })
    eventBus.emit('AUDIO_CONTEXT', {
      scene: 'study',
      phase,
      night: nightWeight(hour),
      studyAudioMode: this.audioMode,
    })
  }

  private publish(): void {
    if (this.disposed) return
    eventBus.emit('STUDY_STATE', {
      connection: {
        state: this.connection.state,
        pending: this.connection.pending,
        message: this.connection.message,
      },
      members: this.members.map((m) => ({ ...m })),
      timers: { bear: { ...this.timers.bear }, her: { ...this.timers.her } },
      latestMessageId: this.latestMessageId,
      lastNudge: this.lastNudge,
      serverOffsetMs: this.serverOffsetMs,
      audioMode: this.audioMode,
    })
  }

  update(_time: number, delta: number): void {
    if (this.disposed || this.travelling || document.hidden) return
    const clampedMs = Math.min(delta, 80)
    const dt = clampedMs / 1000
    this.elapsed += clampedMs
    this.beatTimer += delta
    this.clockTimer += delta

    this.stepActor(dt)
    if (this.partnerPos) {
      const partnerAcc: StudyAccount = this.account() === 'bear' ? 'her' : 'bear'
      const pActor = this.actors.get(partnerAcc)
      if (pActor && this.members.some((m) => m.account === partnerAcc)) {
        const dx = this.partnerPos.targetX - this.partnerPos.x
        const dy = this.partnerPos.targetY - this.partnerPos.y
        const dist = Math.hypot(dx, dy)
        const lerpFactor = this.reducedMotion.matches ? 1 : 1 - Math.exp(-clampedMs / 75)
        if (dist > 0.35) {
          this.partnerPos.x += dx * lerpFactor
          this.partnerPos.y += dy * lerpFactor
        } else {
          this.partnerPos.x = this.partnerPos.targetX
          this.partnerPos.y = this.partnerPos.targetY
        }
        const walking = !this.reducedMotion.matches && (dist > 0.7 || (this.partnerPos.moving && performance.now() - this.partnerPos.lastMoveAt < 350))
        this.partnerPos.walkClock = walking ? this.partnerPos.walkClock + clampedMs : 0
        if (this.isPartnerWalking(partnerAcc)) {
          const memberOutfit = this.members.find((m) => m.account === partnerAcc)?.outfit
          pActor
            .setTexture(characterAtlasKey(memberOutfit), actorFrame(partnerAcc, this.partnerPos.facing, walking, this.partnerPos.walkClock))
            .setPosition(this.partnerPos.x, this.partnerPos.y)
            .setDepth(20 + Math.round(this.partnerPos.y / 10))
            .setVisible(true)
          this.partnerShadow.setPosition(this.partnerPos.x, this.partnerPos.y - 1).setVisible(true)
          this.syncSpeechAnchors()
        } else if (dist > 0.35) {
          this.dirty = true
        }
      }
    }
    this.updateNearbyPrompt()
    this.propsLayer.updateSeasonal(this.elapsed, clampedMs, this.reducedMotion.matches)

    if (this.compactView) {
      const targetY = this.localPose === 'walking' ? Math.max(134, Math.min(182, this.actorPos.y - 42)) : 126
      const lerp = this.reducedMotion.matches ? 1 : Math.min(1, dt * 6)
      this.mobileCamY += (targetY - this.mobileCamY) * lerp
      this.cameras.main.centerOn(STUDY_MOBILE_FOCUS.cx, this.mobileCamY)
    }

    const { hour } = this.currentHourAndPhase()
    const night = studyNightFactor(hour)
    const presentSet = new Set(this.members.map((m) => m.account))
    presentSet.add(this.account())
    this.lighting.update({
      hour,
      night,
      elapsed: this.elapsed,
      lighthouseHex: this.lighthouseHex,
      lampModes: this.lampModes(presentSet, night),
      reducedMotion: this.reducedMotion.matches,
    })
    this.decor.updateLighting(night, this.elapsed, this.reducedMotion.matches)

    if (!this.reducedMotion.matches && this.beatTimer >= 900) {
      this.beatTimer = 0
      this.beat = (this.beat + 1) % 240
      this.dirty = true
    }
    if (this.clockTimer >= 15_000) {
      this.clockTimer = 0
      this.emitAudioAndDay()
      this.dirty = true
    }
    if (this.dirty) this.paintScene()
  }
}
