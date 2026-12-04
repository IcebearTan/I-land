import Phaser from 'phaser'
import { homeRoute, homeWalkable, type Point } from '../../interior/navigation'
import { nightWeight } from '../../audio/types'
import { worldZoom } from '../../visual/layout'
import { CHARACTER_ORIGIN, actorFrame, characterAtlasKey, type Facing } from '../../visual/artV2'
import { isWinterSeason, onSeasonChange } from '../../visual/season'
import { PIXEL_FONT_FAMILY, SCREEN_BODY_PX, screenTextScale } from '../../visual/screenText'
import { eventBus, type GameEvents, type IslandIdentity, type Phase } from '../EventBus'
import { GroveClient } from '../rooms/GroveClient'
import type { MemberPosUpdate } from '../rooms/SharedRoomClient'
import type { GroveSnapshot, GroveView } from '../../grove/types'
import type { RoomAccount, RoomMember } from '../../seaside/types'
import {
  createGroveArt,
  createGroveEffects,
  GROVE_BACKDROP,
  paintGrove,
  type GroveEffectsController,
} from '../art/groveArt'
import { groveSpriteTints } from '../art/groveBackdrop'
import {
  clampGrovePoint,
  findNearbyGroveInteraction,
  groveActorPosition,
  groveGeometry,
  groveLayout,
  hitGroveObject,
  nearestGroveStand,
  type GroveInteraction,
} from '../art/groveNavigation'

interface ActorVisual {
  member: RoomMember
  image: Phaser.GameObjects.Image
  arriving: boolean
  stepping: 'none' | 'to-seat' | 'to-stand'
  walkFacing: Facing
  baseX: number
  baseY: number
  baseRot: number
  generation: number
  tween?: Phaser.Tweens.Tween
}

function facingDelta(dx: number, dy: number, fallback: Facing): Facing {
  if (Math.hypot(dx, dy) < 1) return fallback
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}

const WALK_SPEED = 74
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
const PHASE_PARAM = new URLSearchParams(window.location.search).get('phase')
const PHASE_OVERRIDE: Phase | null =
  PHASE_PARAM === 'day' || PHASE_PARAM === 'dawn' || PHASE_PARAM === 'dusk' || PHASE_PARAM === 'night'
    ? PHASE_PARAM
    : null

const TEA_NOTES = [
  '木桩上的青瓷杯还温热，茶香混着橡树叶的清气。',
  '树荫里风慢慢吹过，抿一口清茶刚刚好。',
] as const
const TRUNK_NOTES = [
  '轻轻拍了拍百年古橡树的树干，几片橡树叶沙沙飘落。',
  '树皮厚实温暖，听得见风穿过高处浓荫的声音。',
] as const

const isUiTarget = (target: EventTarget | null) =>
  typeof HTMLElement !== 'undefined' &&
  target instanceof HTMLElement &&
  Boolean(target.closest('button,input,textarea,select,a,[contenteditable],[role="button"]'))

function readGroveClock(): { hour: number; phase: Phase; time: string } {
  const now = new Date()
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  if (PHASE_OVERRIDE) {
    const hour = { day: 12, dawn: 6.5, dusk: 18.2, night: 22 }[PHASE_OVERRIDE]
    return { hour, phase: PHASE_OVERRIDE, time }
  }
  const hour = now.getHours() + now.getMinutes() / 60
  const phase: Phase = hour < 6 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk'
  return { hour, phase, time }
}

/** 《古树荫下》双人轻量乘凉共享场景：进场自由漫步，可并肩靠树坐下、轻靠，昼夜自然光影。 */
export class GroveScene extends Phaser.Scene {
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private room?: GroveClient
  private connection: GroveView = { state: 'joining', pending: false }
  private members: RoomMember[] = []
  private actors = new Map<RoomAccount, ActorVisual>()
  private snapshot?: GroveSnapshot
  private backdrop!: Phaser.GameObjects.Image
  private effects?: GroveEffectsController
  private destination?: Phaser.GameObjects.Graphics
  private prompt?: Phaser.GameObjects.Container
  private promptBg?: Phaser.GameObjects.Graphics
  private promptText?: Phaser.GameObjects.Text
  private roamShadow?: Phaser.GameObjects.Ellipse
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
  private notice?: { text: string; until: number }
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private pressedKeys = new Set<string>()
  private moveInput = { x: 0, y: 0 }
  private roamPos: Point | null = null
  private roamed = false
  private roamFacing: Facing = 'down'
  private walkClock = 0
  private path: Point[] = []
  private arrivalAction?: () => void
  private afterStand?: () => void
  private standRequested = false
  private nearby: GroveInteraction | null = null
  private lastPromptLabel: string | null = null
  private flavorStep = 0
  private remoteRoam: { nx: number; ny: number; x: number; y: number; targetX: number; targetY: number; facing: Facing; moving: boolean; walkClock: number; lastMoveAt: number } | null = null

  constructor() {
    super('Grove')
  }

  init(identity: IslandIdentity): void {
    this.lifetime++
    this.identity = { ...identity }
    this.members = []; this.actors = new Map(); this.snapshot = undefined
    this.connection = { state: 'joining', pending: false }
    this.panelOpen = false; this.travelling = false; this.disposed = false; this.resumingConnection = false
    this.elapsed = 0; this.paintTimer = 0; this.stateTimer = 0; this.notice = undefined
    this.effects = undefined; this.pressedKeys.clear(); this.moveInput = { x: 0, y: 0 }
    this.roamPos = null; this.roamed = false; this.roamFacing = 'down'; this.walkClock = 0
    this.path = []; this.arrivalAction = undefined; this.afterStand = undefined
    this.standRequested = false; this.nearby = null; this.lastPromptLabel = null; this.flavorStep = 0; this.remoteRoam = null
  }

  create(): void {
    const lifetime = this.lifetime
    createGroveArt(this); this.fit()
    this.backdrop = this.add.image(0, 0, GROVE_BACKDROP).setOrigin(0).setCrop(0, 0, this.width, this.height)
    this.effects = createGroveEffects(this)
    this.initRoamOverlays()
    this.paint(true)

    this.room = new GroveClient({
      account: this.account(),
      onStatus: (view) => {
        if (lifetime !== this.lifetime || this.disposed || this.travelling) return
        this.connection = view
        if (view.state === 'connected' && view.snapshot && view.snapshot !== this.snapshot) return
        if (view.state !== 'connected') {
          if (view.state === 'away' || view.state === 'reconnecting') this.resumingConnection = true
          this.clearActors(); this.resetRoamState()
        }
        this.publish(); this.updateNearbyPrompt(true)
      },
      onSnapshot: (snap) => { if (lifetime === this.lifetime) this.receive(snap) },
      onMemberPos: (pos) => {
        if (lifetime === this.lifetime && !this.disposed && !this.travelling) this.applyRemotePos(pos)
      },
    })

    const onAction = ({ action }: GameEvents['GROVE_ACTION']) => {
      if (!this.canAct() || this.pose() === 'arriving') return
      this.cancelPath(); this.afterStand = undefined; this.standRequested = false
      if (action === 'sit' && this.pose() === 'standing') {
        this.walkToSeatAndSit('seated')
        return
      }
      const pose = action === 'stand' ? 'standing' : action === 'lean' ? 'leaning' : 'seated'
      void this.room?.setPose(pose)
    }
    const retry = () => { if (!this.panelOpen && !this.travelling && !this.disposed) this.room?.retry() }
    const requestState = () => this.publish()
    const onOpen = () => {
      this.panelOpen = true; this.clearMoveInputs(); this.cancelPath()
      this.input.keyboard!.resetKeys(); this.input.keyboard!.enabled = false; this.input.keyboard!.disableGlobalCapture()
      this.updateNearbyPrompt(true)
    }
    const onClose = () => {
      this.panelOpen = false; this.clearMoveInputs()
      this.input.keyboard!.enabled = true; this.updateNearbyPrompt(true)
    }
    const onIdentity = (id: IslandIdentity) => { this.identity = { ...id }; this.publish() }
    const onScene = ({ scene, transitioning }: { scene: string; transitioning: boolean }) => {
      if (scene !== 'grove' || !transitioning) return
      this.travelling = true; this.clearMoveInputs(); this.cancelPath(); this.stopAnimations()
      this.input.keyboard!.resetKeys(); this.room?.dispose(); this.updateNearbyPrompt(true)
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
    const onKeyDown = (event: KeyboardEvent) => {
      if (this.panelOpen || this.travelling || isUiTarget(event.target)) return
      if (MOVE_KEYS.has(event.code)) {
        this.pressedKeys.add(event.code); this.cancelPath()
        if (this.canAct() && this.pose() !== 'standing' && this.pose() !== 'arriving') this.requestStandUp()
        return
      }
      if (event.repeat) return
      if (event.code === 'Escape') eventBus.emit('TRAVEL_REQUEST', { from: 'grove', to: 'island' })
      if (event.code === 'Space' || event.code === 'KeyE') this.tryInteract()
    }
    const onKeyUp = (event: KeyboardEvent) => { this.pressedKeys.delete(event.code) }
    const onPointerDown = (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (!this.canAct() || this.pose() === 'arriving' || objects.length) return
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      const me = this.selfActor()
      if (!me) return
      const companion = this.members.find((m) => m.account !== this.account())
      const from = this.currentSelfPos(me)
      const hit = hitGroveObject(this.width, this.height, wp, from, me.member.seat, this.pose(), Boolean(companion && companion.pose !== 'standing'))
      if (hit) {
        if (hit.kind === 'seat' && this.pose() !== 'standing') { this.executeInteraction(hit); return }
        if (this.pose() !== 'standing') this.requestStandUp(() => this.walkToInteraction(hit))
        else this.walkToInteraction(hit)
        return
      }
      const target = clampGrovePoint(this.width, this.height, wp)
      if (!homeWalkable(groveGeometry(this.width, this.height), target.x, target.y)) return
      if (this.pose() !== 'standing') this.requestStandUp(() => this.goTo(target))
      else this.goTo(target)
    }
    const onBlur = () => { this.clearMoveInputs(); this.input.keyboard!.resetKeys() }

    const keys = this.input.keyboard!.addKeys('E,SPACE,ESC', false) as Record<string, Phaser.Input.Keyboard.Key>
    this.input.keyboard!.enabled = true; this.input.keyboard!.disableGlobalCapture()
    eventBus.on('GROVE_ACTION', onAction); eventBus.on('GROVE_RECONNECT', retry)
    eventBus.on('GROVE_REQUEST_STATE', requestState); eventBus.on('IDENTITY_CHANGED', onIdentity)
    eventBus.on('PANEL_OPENED', onOpen); eventBus.on('PANEL_CLOSED', onClose)
    eventBus.on('SCENE_CHANGED', onScene); eventBus.on('MOVE_INPUT', onMove)
    eventBus.on('INTERACT', onInteract); eventBus.on('INTERACTION_REQUEST_STATE', onInteractionReq)
    this.input.keyboard!.on('keydown', onKeyDown); this.input.keyboard!.on('keyup', onKeyUp)
    this.input.on('pointerdown', onPointerDown)
    this.game.events.on('blur', onBlur)
    this.scale.on('resize', this.resize, this)
    const offSeason = onSeasonChange(() => {
      if (this.disposed) return
      this.roamShadow?.setFillStyle(isWinterSeason() ? 0x6486ac : 0x223822, 0.28)
      this.paint(true)
    })

    const cleanup = () => {
      if (this.disposed) return
      this.disposed = true; this.lifetime++; this.room?.dispose(); this.room = undefined
      offSeason()
      this.clearActors(); this.clearMoveInputs(); this.cancelPath(); this.resetRoamState()
      this.effects?.destroy(); this.effects = undefined
      eventBus.off('GROVE_ACTION', onAction); eventBus.off('GROVE_RECONNECT', retry)
      eventBus.off('GROVE_REQUEST_STATE', requestState); eventBus.off('IDENTITY_CHANGED', onIdentity)
      eventBus.off('PANEL_OPENED', onOpen); eventBus.off('PANEL_CLOSED', onClose)
      eventBus.off('SCENE_CHANGED', onScene); eventBus.off('MOVE_INPUT', onMove)
      eventBus.off('INTERACT', onInteract); eventBus.off('INTERACTION_REQUEST_STATE', onInteractionReq)
      eventBus.emit('INTERACTION_CHANGED', { label: null })
      this.input.keyboard!.off('keydown', onKeyDown); this.input.keyboard!.off('keyup', onKeyUp)
      this.input.off('pointerdown', onPointerDown); this.game.events.off('blur', onBlur)
      this.input.keyboard!.resetKeys(); this.input.keyboard!.disableGlobalCapture()
      Object.values(keys).forEach((k) => this.input.keyboard!.removeKey(k, true, true))
      this.scale.off('resize', this.resize, this)
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup); this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    if (!this.reducedMotion.matches) this.cameras.main.fadeIn(300)
    this.publish(); this.updateNearbyPrompt(true)
    eventBus.emit('SCENE_READY', { scene: 'grove', identity: this.identity })
    this.room.start()
  }

  private initRoamOverlays(): void {
    this.destination = this.add.graphics().setDepth(5).setVisible(false)
    this.destination.lineStyle(1, 0xfdf6e9, 0.92).strokeEllipse(0, 0, 12, 5)
    this.roamShadow = this.add.ellipse(0, 0, 12, 4, isWinterSeason() ? 0x6486ac : 0x223822, 0.28).setDepth(9).setVisible(false)
    this.promptBg = this.add.graphics()
    this.promptText = this.add
      .text(0, 0, '', { fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_BODY_PX, color: '#3b2117', resolution: 3 })
      .setOrigin(0.5)
    const zone = this.add.zone(0, 0, 148, 34).setInteractive({ useHandCursor: true })
    zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation(); this.tryInteract()
    })
    this.prompt = this.add.container(0, 0, [this.promptBg, this.promptText, zone]).setDepth(60).setVisible(false)
  }

  private account(): RoomAccount { return this.identity.account ?? this.identity.character }
  private selfActor(): ActorVisual | undefined { return this.actors.get(this.account()) }
  private pose(): 'arriving' | RoomMember['pose'] {
    const actor = this.selfActor()
    return actor?.arriving ? 'arriving' : actor?.member.pose ?? 'standing'
  }
  private canAct(): boolean {
    return !this.disposed && !this.panelOpen && !this.travelling && this.connection.state === 'connected'
      && !this.connection.pending && this.members.some((m) => m.account === this.account())
  }
  private clearMoveInputs(): void { this.pressedKeys.clear(); this.moveInput = { x: 0, y: 0 } }
  private cancelPath(): void { this.path = []; this.arrivalAction = undefined; this.destination?.setVisible(false) }
  private resetRoamState(): void {
    this.roamPos = null; this.roamed = false; this.roamFacing = 'down'; this.walkClock = 0
    this.afterStand = undefined; this.standRequested = false; this.nearby = null
    this.roamShadow?.setVisible(false); this.prompt?.setVisible(false); this.destination?.setVisible(false)
  }
  private currentSelfPos(actor: ActorVisual): Point { return this.roamPos ? { ...this.roamPos } : { x: actor.image.x, y: actor.image.y } }

  private requestStandUp(after?: () => void): void {
    if (after) this.afterStand = after
    if (this.standRequested || !this.canAct()) return
    this.standRequested = true
    void this.room?.setPose('standing').then((ok) => { if (!ok) { this.standRequested = false; this.afterStand = undefined } })
  }

  private goTo(target: Point, onArrive?: () => void): void {
    const actor = this.selfActor()
    if (!actor || actor.member.pose !== 'standing') return
    this.cancelPath()
    const from = this.currentSelfPos(actor)
    const geom = groveGeometry(this.width, this.height)
    const safeFrom = homeWalkable(geom, from.x, from.y) ? from : nearestGroveStand(this.width, this.height, from, [from])
    const route = homeRoute(geom, safeFrom, target)
    if (!route) { if (onArrive && Math.hypot(target.x - from.x, target.y - from.y) < 28) onArrive(); return }
    this.roamPos = { ...safeFrom }; this.path = route; this.arrivalAction = onArrive
    this.destination?.setPosition(target.x, target.y).setVisible(true)
  }

  private walkToInteraction(hit: GroveInteraction): void {
    const actor = this.selfActor()
    if (!actor) return
    const from = this.currentSelfPos(actor)
    if (Math.hypot(hit.point.x - from.x, hit.point.y - from.y) <= 12) { this.cancelPath(); this.executeInteraction(hit); return }
    this.goTo(hit.point, () => this.executeInteraction(hit))
  }

  private walkToSeatAndSit(targetPose: 'seated' | 'leaning' = 'seated'): void {
    const actor = this.selfActor()
    if (!actor) return
    const layout = groveLayout(this.width, this.height)
    const stand = nearestGroveStand(this.width, this.height, this.currentSelfPos(actor), [
      { x: layout.seats[actor.member.seat], y: layout.standingY },
      { x: layout.center, y: layout.standingY },
    ])
    const from = this.currentSelfPos(actor)
    if (Math.hypot(stand.x - from.x, stand.y - from.y) <= 10) {
      this.cancelPath()
      void this.room?.setPose(targetPose)
      return
    }
    this.goTo(stand, () => {
      if (this.canAct() && this.pose() === 'standing') void this.room?.setPose(targetPose)
    })
  }

  private tryInteract(): void {
    if (!this.canAct() || this.pose() === 'arriving') return
    if (this.pose() !== 'standing') { void this.room?.setPose('standing'); return }
    this.updateNearbyPrompt()
    if (this.nearby) this.executeInteraction(this.nearby)
  }

  private flashNotice(text: string): void { this.notice = { text, until: performance.now() + 4500 }; this.publish() }

  private executeInteraction(item: GroveInteraction): void {
    if (!this.canAct() || this.pose() === 'arriving') return
    this.cancelPath()
    if (item.kind === 'seat') {
      if (this.pose() === 'leaning') void this.room?.setPose('seated')
      else if (this.pose() === 'seated') {
        const comp = this.members.find((m) => m.account !== this.account())
        void this.room?.setPose(comp && comp.pose !== 'standing' ? 'leaning' : 'standing')
      } else void this.room?.setPose('seated')
      return
    }
    if (item.kind === 'trunk') {
      const layout = groveLayout(this.width, this.height)
      this.effects?.burstLeaves(layout.center, layout.rootY - 12)
      eventBus.emit('TREE_SFX', { kind: 'rustle' })
      this.flashNotice(TRUNK_NOTES[this.flavorStep++ % TRUNK_NOTES.length])
      return
    }
    if (item.kind === 'tea') {
      const comp = this.members.find((m) => m.account !== this.account())
      this.flashNotice(comp ? `给${comp.display}和自己添了半杯树荫清茶，微风轻拂。` : TEA_NOTES[this.flavorStep++ % TEA_NOTES.length])
      return
    }
    if (item.kind === 'lantern') {
      const { phase } = readGroveClock()
      this.flashNotice(phase === 'night' || phase === 'dusk' ? '树根旁的玻璃罐灯正暖暖亮着，几只萤火虫绕着光晕打转。' : '树根旁的玻璃罐灯擦得透亮，入夜后会自动点起暖光。')
      return
    }
    if (item.kind === 'exit') eventBus.emit('TRAVEL_REQUEST', { from: 'grove', to: 'island' })
  }

  private receive(snapshot: GroveSnapshot): void {
    if (this.disposed || this.travelling) return
    const prevMembers = this.members
    const resuming = this.resumingConnection
    this.resumingConnection = false
    this.snapshot = snapshot; this.members = snapshot.members.map((m) => ({ ...m }))
    const present = new Set(this.members.map((m) => m.account))
    for (const [acc, actor] of this.actors) if (!present.has(acc)) { this.stopActor(actor); actor.image.destroy(); this.actors.delete(acc) }

    let triggerAfterStand: (() => void) | undefined
    for (const member of this.members) {
      let actor = this.actors.get(member.account)
      const isSelf = member.account === this.account()
      const oldPose = actor?.member.pose, oldSeat = actor?.member.seat
      const comp = this.members.find((o) => o.account !== member.account)
      const compChanged = prevMembers.find((o) => o.account !== member.account)?.pose !== comp?.pose
      if (!actor) {
        const spawn = groveActorPosition(this.width, this.height, member.seat, member.pose, comp?.pose)
        const tint = groveSpriteTints(readGroveClock().hour).props
        actor = {
          member, arriving: false, stepping: 'none', walkFacing: 'down',
          baseX: spawn.x, baseY: spawn.y, baseRot: 0, generation: 0,
          image: this.add.image(spawn.x, spawn.y, characterAtlasKey(member.outfit ?? (isSelf ? this.identity.outfit : undefined)), actorFrame(member.sprite, 'down')).setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y).setDepth(14 + member.seat).setTint(tint),
        }
        this.actors.set(member.account, actor)
      }
      actor.member = member
      if (isSelf && member.pose !== 'standing') {
        this.cancelPath(); this.roamPos = null; this.roamed = false; this.roamFacing = 'down'
        this.standRequested = false; this.afterStand = undefined; this.roamShadow?.setVisible(false)
      }
      if (isSelf && member.pose === 'standing' && oldPose !== 'standing') {
        this.roamPos = { ...groveActorPosition(this.width, this.height, member.seat, 'standing') }
        this.roamed = false; this.roamFacing = 'down'; this.standRequested = false
        if (this.afterStand) { triggerAfterStand = this.afterStand; this.afterStand = undefined }
      }
      if (!isSelf && member.pose !== 'standing') this.remoteRoam = null
      if (!isSelf && member.pose === 'standing' && typeof member.x === 'number' && typeof member.y === 'number') {
        const pt = this.denormalizeGrovePos(member.x, member.y, member.seat)
        if (!this.remoteRoam) {
          this.remoteRoam = { nx: member.x, ny: member.y, x: pt.x, y: pt.y, targetX: pt.x, targetY: pt.y, facing: member.facing ?? 'down', moving: Boolean(member.moving), walkClock: 0, lastMoveAt: performance.now() }
          actor.baseX = pt.x; actor.baseY = pt.y; actor.image.setPosition(pt.x, pt.y)
        } else {
          this.remoteRoam.nx = member.x; this.remoteRoam.ny = member.y; this.remoteRoam.targetX = pt.x; this.remoteRoam.targetY = pt.y
          if (member.facing) this.remoteRoam.facing = member.facing
        }
      }
      if (oldPose !== member.pose || oldSeat !== member.seat || (member.pose === 'leaning' && compChanged)) {
        if (oldPose === 'standing' && member.pose !== 'standing' && !resuming && !this.reducedMotion.matches) {
          this.arriveToSeat(actor)
        } else if (oldPose && oldPose !== 'standing' && member.pose === 'standing' && !resuming && !triggerAfterStand && !this.reducedMotion.matches) {
          this.stepOffSeat(actor)
        } else {
          this.stopActor(actor); actor.arriving = false; this.place(actor, !resuming && oldPose !== undefined)
        }
      } else if (!actor.arriving && !actor.tween?.isPlaying()) {
        const isRemoteRoam = !isSelf && member.pose === 'standing' && this.remoteRoam !== null
        if (!(isSelf && member.pose === 'standing' && this.roamed) && !isRemoteRoam) this.place(actor)
      }
    }
    if (triggerAfterStand) { const s = this.selfActor(); if (s) { this.stopActor(s); this.place(s, false) }; triggerAfterStand() }
    this.publish(); this.updateNearbyPrompt(true)
  }

  private stopActor(actor: ActorVisual): void {
    actor.generation++
    actor.stepping = 'none'
    actor.tween?.stop()
    actor.tween = undefined
  }
  private stopAnimations(): void { this.actors.forEach((a) => this.stopActor(a)) }
  private clearActors(): void { this.stopAnimations(); this.actors.forEach((a) => a.image.destroy()); this.actors.clear(); this.members = []; this.remoteRoam = null }

  private normalizeGrovePos(pos: Point): { x: number; y: number } {
    const geom = groveGeometry(this.width, this.height)
    const nx = Phaser.Math.Clamp((pos.x - geom.walkable.x) / Math.max(1, geom.walkable.w), 0, 1)
    const ny = Phaser.Math.Clamp((pos.y - geom.walkable.y) / Math.max(1, geom.walkable.h), 0, 1)
    return { x: nx * 1000, y: ny * 1000 }
  }

  private denormalizeGrovePos(rx: number, ry: number, seat: 0 | 1): Point {
    const geom = groveGeometry(this.width, this.height)
    const raw = {
      x: geom.walkable.x + Phaser.Math.Clamp(rx / 1000, 0, 1) * geom.walkable.w,
      y: geom.walkable.y + Phaser.Math.Clamp(ry / 1000, 0, 1) * geom.walkable.h,
    }
    return nearestGroveStand(this.width, this.height, raw, [raw, groveActorPosition(this.width, this.height, seat, 'standing')])
  }

  private applyRemotePos(pos: MemberPosUpdate): void {
    if (pos.account === this.account()) return
    const actor = this.actors.get(pos.account)
    if (!actor || actor.member.pose !== 'standing') return
    const pt = this.denormalizeGrovePos(pos.x, pos.y, actor.member.seat)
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
    const comp = this.members.find((m) => m.account !== this.account())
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
    actor.baseX = this.remoteRoam.x; actor.baseY = this.remoteRoam.y
    actor.image
      .setRotation(0)
      .setTexture(characterAtlasKey(comp.outfit), actorFrame(comp.sprite, this.remoteRoam.facing, walking, this.remoteRoam.walkClock))
      .setPosition(this.remoteRoam.x, this.remoteRoam.y)
      .setDepth(14 + Math.round(this.remoteRoam.y / 12))
  }

  private fit(): void {
    const { width, height } = this.scale.gameSize
    const zoom = worldZoom(width, height)
    this.width = Math.max(1, Math.ceil(width / zoom)); this.height = Math.max(1, Math.ceil(height / zoom))
    this.cameras.main.setZoom(zoom).centerOn(this.width / 2, this.height / 2)
  }

  private resize(): void {
    this.stopAnimations(); this.fit()
    this.actors.forEach((actor) => {
      actor.arriving = false
      if (actor.member.account === this.account() && actor.member.pose === 'standing' && this.roamed && this.roamPos) {
        const clamped = nearestGroveStand(this.width, this.height, this.roamPos, [this.roamPos, groveActorPosition(this.width, this.height, actor.member.seat, 'standing')])
        this.roamPos = clamped; actor.baseX = clamped.x; actor.baseY = clamped.y; actor.image.setPosition(clamped.x, clamped.y)
      } else if (actor.member.account !== this.account() && actor.member.pose === 'standing' && this.remoteRoam) {
        const pt = this.denormalizeGrovePos(this.remoteRoam.nx, this.remoteRoam.ny, actor.member.seat)
        this.remoteRoam.x = pt.x; this.remoteRoam.y = pt.y; this.remoteRoam.targetX = pt.x; this.remoteRoam.targetY = pt.y
        actor.baseX = pt.x; actor.baseY = pt.y; actor.image.setPosition(pt.x, pt.y)
      } else this.place(actor)
    })
    this.paint(true); this.backdrop.setCrop(0, 0, this.width, this.height); this.publish(); this.updateNearbyPrompt(true)
  }

  private settledFrame(actor: ActorVisual): string {
    const { sprite, pose, seat } = actor.member
    if (pose === 'standing') return actorFrame(sprite, 'down')
    if (pose === 'leaning') return `${sprite}-sit-${seat === 0 ? 'right' : 'left'}`
    return `${sprite}-sit-down`
  }

  private settledRotation(actor: ActorVisual): number {
    if (actor.member.pose !== 'leaning') return 0
    const comp = this.members.find((m) => m.account !== actor.member.account)
    const angle = comp?.pose === 'leaning' ? 0.095 : 0.08
    return actor.member.seat === 0 ? angle : -angle
  }

  /** 从站立走上蒲草凉垫，再轻轻转身落座回弹（绝不直接切换坐姿空中滑行）。 */
  private arriveToSeat(actor: ActorVisual): void {
    this.stopActor(actor)
    const comp = this.members.find((m) => m.account !== actor.member.account)
    const target = groveActorPosition(this.width, this.height, actor.member.seat, actor.member.pose, comp?.pose)
    const dx = target.x - actor.image.x
    const dy = target.y - actor.image.y
    const dist = Math.hypot(dx, dy)
    const walkMs = Math.max(220, Math.min(520, Math.round((dist / WALK_SPEED) * 1000)))
    const gen = actor.generation
    actor.arriving = true
    actor.stepping = 'to-seat'
    actor.walkFacing = facingDelta(dx, dy, 'up')
    actor.baseX = target.x; actor.baseY = target.y; actor.baseRot = this.settledRotation(actor)
    const atlas = characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined))
    actor.image.setRotation(0).setTexture(atlas, actorFrame(actor.member.sprite, actor.walkFacing, true, this.elapsed))
    actor.tween = this.tweens.add({
      targets: actor.image,
      x: target.x,
      y: target.y,
      duration: walkMs,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (gen !== actor.generation || this.disposed || this.travelling) return
        actor.stepping = 'none'
        const frame = this.settledFrame(actor)
        const rot = this.settledRotation(actor)
        actor.baseX = target.x; actor.baseY = target.y; actor.baseRot = rot
        actor.image
          .setPosition(target.x, target.y - 2)
          .setRotation(rot)
          .setTexture(characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined)), frame)
          .setDepth(14 + Math.round(target.y / 12))
        this.effects?.burstSitPuff(target.x, target.y)
        actor.tween = this.tweens.add({
          targets: actor.image,
          y: target.y,
          duration: 180,
          ease: 'Sine.easeOut',
          onComplete: () => {
            if (gen !== actor.generation || this.disposed || this.travelling) return
            actor.tween = undefined
            actor.arriving = false
            this.publish()
            this.updateNearbyPrompt(true)
          },
        })
      },
    })
  }

  /** 从凉垫起身并迈步走下到站立点。 */
  private stepOffSeat(actor: ActorVisual): void {
    this.stopActor(actor)
    const target = groveActorPosition(this.width, this.height, actor.member.seat, 'standing')
    const gen = actor.generation
    actor.arriving = false
    actor.stepping = 'to-stand'
    actor.walkFacing = 'down'
    actor.baseX = target.x; actor.baseY = target.y; actor.baseRot = 0
    if (actor.member.account === this.account()) { this.roamPos = { ...target }; this.roamFacing = 'down' }
    const atlas = characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined))
    actor.image.setRotation(0).setTexture(atlas, actorFrame(actor.member.sprite, 'down', true, this.elapsed))
    actor.tween = this.tweens.add({
      targets: actor.image,
      x: target.x,
      y: target.y,
      duration: 240,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (gen !== actor.generation || this.disposed || this.travelling) return
        actor.stepping = 'none'
        actor.tween = undefined
        actor.image.setPosition(target.x, target.y).setRotation(0).setTexture(characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined)), actorFrame(actor.member.sprite, 'down'))
        actor.image.setDepth(14 + Math.round(target.y / 12))
        this.updateNearbyPrompt(true)
      },
    })
  }

  private place(actor: ActorVisual, animate = false): void {
    const comp = this.members.find((m) => m.account !== actor.member.account)
    const { x, y } = groveActorPosition(this.width, this.height, actor.member.seat, actor.member.pose, comp?.pose)
    if (actor.member.account === this.account() && actor.member.pose === 'standing') { this.roamPos = { x, y }; this.roamFacing = 'down' }
    const frame = this.settledFrame(actor)
    const rot = this.settledRotation(actor)
    const atlas = characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined))
    actor.baseX = x; actor.baseY = y; actor.baseRot = rot
    if (animate && !this.reducedMotion.matches) {
      const gen = actor.generation
      actor.image.setTexture(atlas, frame)
      actor.tween = this.tweens.add({
        targets: actor.image, x, y, rotation: rot, duration: 340, ease: 'Sine.easeInOut',
        onComplete: () => { if (gen === actor.generation) actor.tween = undefined },
      })
    } else actor.image.setPosition(x, y).setRotation(rot).setTexture(atlas, frame)
    actor.image.setDepth(14 + Math.round(y / 12))
  }

  /** 古树坐下/并肩轻靠活态微动画：错拍轻呼吸、树荫微风轻晃、偶发相视望向身旁伴侣。 */
  private updateSeatedAnimations(): void {
    if (this.reducedMotion.matches) return
    const seatedAccounts = this.members.filter((m) => m.pose !== 'standing')
    const bothSeated = seatedAccounts.length >= 2
    for (const actor of this.actors.values()) {
      const atlas = characterAtlasKey(actor.member.outfit ?? (actor.member.account === this.account() ? this.identity.outfit : undefined))
      if (actor.stepping !== 'none') {
        actor.image.setTexture(atlas, actorFrame(actor.member.sprite, actor.walkFacing, true, this.elapsed))
        continue
      }
      if (actor.arriving || actor.tween?.isPlaying() || actor.member.pose === 'standing') continue
      const { sprite, pose, seat } = actor.member
      const phase = seat * 1.85
      if (pose === 'leaning') {
        // 并肩依偎：同步慢节拍舒缓呼吸与轻柔贴靠
        const breath = Math.sin(this.elapsed * 0.0022) * 0.55
        const sway = Math.sin(this.elapsed * 0.0017) * 0.016
        actor.image
          .setPosition(actor.baseX, actor.baseY + breath)
          .setRotation(actor.baseRot + sway)
          .setTexture(atlas, `${sprite}-sit-${seat === 0 ? 'right' : 'left'}`)
      } else {
        // 树荫静坐：错拍轻呼吸 + 偶发温柔侧头望向身旁伴侣（单人时悠闲左右张望树荫风景）
        const breath = Math.sin(this.elapsed * 0.002 + phase) * 0.45
        const breezeSway = Math.sin(this.elapsed * 0.0014 + phase) * 0.015
        const cycleMs = 6800
        const t = (this.elapsed + seat * 2900) % cycleMs
        let frame = `${sprite}-sit-down`
        if (t > 4400 && t < 6100) {
          if (bothSeated) {
            frame = `${sprite}-sit-${seat === 0 ? 'right' : 'left'}`
          } else {
            const lookCycle = Math.floor(this.elapsed / cycleMs) % 2
            frame = `${sprite}-sit-${lookCycle === 0 ? 'left' : 'right'}`
          }
        }
        actor.image
          .setPosition(actor.baseX, actor.baseY + breath)
          .setRotation(breezeSway)
          .setTexture(atlas, frame)
      }
    }
  }

  private stepRoaming(dt: number): void {
    const actor = this.selfActor()
    if (!actor || actor.arriving || actor.member.pose !== 'standing' || !this.canAct() || actor.tween?.isPlaying()) {
      this.roamShadow?.setVisible(false); return
    }
    const pos = this.roamPos ?? { x: actor.image.x, y: actor.image.y }
    this.roamPos = pos
    const geom = groveGeometry(this.width, this.height)
    const kx = (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0) - (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0)
    const ky = (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0) - (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0)
    let vx = kx || this.moveInput.x, vy = ky || this.moveInput.y

    if (vx || vy) {
      this.cancelPath()
      const mag = Math.hypot(vx, vy); if (mag > 1) { vx /= mag; vy /= mag }
      const nx = pos.x + vx * WALK_SPEED * dt, ny = pos.y + vy * WALK_SPEED * dt
      let moved = false
      if (homeWalkable(geom, nx, ny)) { pos.x = nx; pos.y = ny; moved = true }
      else {
        if (vx && homeWalkable(geom, nx, pos.y)) { pos.x = nx; moved = true }
        if (vy && homeWalkable(geom, pos.x, ny)) { pos.y = ny; moved = true }
      }
      this.roamFacing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'
      if (moved) { this.roamed = true; this.walkClock += dt }
      const selfAtlas = characterAtlasKey(actor.member.outfit ?? this.identity.outfit)
      actor.image.setTexture(selfAtlas, actorFrame(actor.member.sprite, this.roamFacing, moved && !this.reducedMotion.matches, this.walkClock * 1000))
    } else if (this.path.length > 0) {
      const next = this.path[0], dx = next.x - pos.x, dy = next.y - pos.y, dist = Math.hypot(dx, dy), step = WALK_SPEED * 1.12 * dt
      if (dist <= step + 0.8) {
        pos.x = next.x; pos.y = next.y; this.roamed = true; this.path.shift()
        if (this.path.length === 0) { this.destination?.setVisible(false); const done = this.arrivalAction; this.arrivalAction = undefined; done?.() }
      } else {
        pos.x += (dx / dist) * step; pos.y += (dy / dist) * step; this.roamed = true
        this.roamFacing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
        this.walkClock += dt
        actor.image.setTexture(characterAtlasKey(actor.member.outfit ?? this.identity.outfit), actorFrame(actor.member.sprite, this.roamFacing, !this.reducedMotion.matches, this.walkClock * 1000))
      }
    } else if (this.roamed) actor.image.setTexture(characterAtlasKey(actor.member.outfit ?? this.identity.outfit), actorFrame(actor.member.sprite, this.roamFacing))

    if (this.roamed) actor.image.setPosition(pos.x, pos.y).setDepth(14 + Math.round(pos.y / 12))
    this.roamShadow?.setPosition(pos.x, pos.y - 1).setVisible(true)
    const norm = this.normalizeGrovePos(pos)
    const isMoving = Math.hypot(vx, vy) > 0.05 || this.path.length > 0
    this.room?.sendPosition(norm.x, norm.y, this.roamFacing, isMoving)
  }

  private updateNearbyPrompt(force = false): void {
    const actor = this.selfActor()
    const canRoam = Boolean(actor && !actor.arriving && actor.member.pose === 'standing' && this.canAct())
    const next = canRoam && actor ? findNearbyGroveInteraction(this.width, this.height, this.currentSelfPos(actor), actor.member.seat) : null
    this.nearby = next
    const label = next ? next.label : null
    if (force || label !== this.lastPromptLabel) { this.lastPromptLabel = label; eventBus.emit('INTERACTION_CHANGED', { label }) }
    if (!this.prompt || !this.promptBg || !this.promptText) return
    if (!next) { this.prompt.setVisible(false); return }
    this.promptText.setText(`[E] ${next.label}`).setScale(screenTextScale(this.cameras.main.zoom || 1))
    const w = Math.max(48, this.promptText.displayWidth + 10), h = Math.max(13, this.promptText.displayHeight + 5)
    this.promptBg.clear().fillStyle(0x3b2117, 0.35).fillRect(-w / 2 + 1, -h / 2 + 1, w, h)
      .fillStyle(0xfdf6e9, 0.97).fillRect(-w / 2, -h / 2, w, h).lineStyle(1, 0x6e4529, 1).strokeRect(-w / 2, -h / 2, w, h)
    const bob = this.reducedMotion.matches ? 0 : Math.sin(this.elapsed * 0.004) * 1.1
    this.prompt.setPosition(Math.max(42, Math.min(this.width - 42, next.promptX)), Math.max(36, next.promptY + bob)).setVisible(true)
  }

  private effectsPayload(hour: number, force = false) {
    const seatedCount = this.members.filter((m) => m.pose !== 'standing').length
    const leaningCount = this.members.filter((m) => m.pose === 'leaning').length
    return {
      width: this.width,
      height: this.height,
      hour,
      elapsed: this.reducedMotion.matches ? 0 : this.elapsed,
      seatedCount,
      leaningCount,
      leaning: leaningCount > 0,
      reducedMotion: this.reducedMotion.matches,
      force,
    }
  }

  private paint(forceEffects = false): void {
    const { hour } = readGroveClock()
    paintGrove(this, this.width, this.height, hour)
    const { props } = groveSpriteTints(hour)
    for (const actor of this.actors.values()) actor.image.setTint(props)
    this.effects?.update(this.effectsPayload(hour, forceEffects))
  }

  private publish(): void {
    if (this.disposed) return
    const { hour, phase, time } = readGroveClock()
    eventBus.emit('GROVE_STATE', {
      pose: this.pose(), phase, time,
      connection: { state: this.connection.state, pending: this.connection.pending, message: this.connection.message },
      members: this.members.map((m) => ({ ...m })),
      companion: this.members.find((m) => m.account !== this.account()),
      notice: this.notice && this.notice.until > performance.now() ? this.notice.text : undefined,
    })
    eventBus.emit('AUDIO_CONTEXT', {
      scene: 'grove', phase,
      night: PHASE_OVERRIDE ? ({ day: 0, dawn: 0.5, dusk: 0.4, night: 1 }[phase]) : nightWeight(hour),
    })
  }

  update(_time: number, delta: number): void {
    const clampedMs = Math.min(delta, 100)
    this.elapsed += clampedMs
    this.stepRoaming(clampedMs / 1000)
    this.stepRemoteRoam(clampedMs)
    this.updateSeatedAnimations()
    this.updateNearbyPrompt()
    this.paintTimer += delta; this.stateTimer += delta
    if (this.paintTimer > (this.reducedMotion.matches ? 3000 : 800)) { this.paintTimer = 0; this.paint() }
    else {
      const { hour } = readGroveClock()
      this.effects?.update(this.effectsPayload(hour))
    }
    if (this.stateTimer > 1000) { this.stateTimer = 0; this.publish() }
  }
}
