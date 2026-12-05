import Phaser from 'phaser'
import { worldZoom } from '../../visual/layout'
import { CHARACTER_ORIGIN, CHARACTER_FOOT, GARDEN_FLOWERS_ATLAS, PROP_KEYS, WINTER_ISLAND_KEYS, actorFrame, characterAtlasKey, pickFacing, type Facing } from '../../visual/artV2'
import { getActiveSeason, isWinterSeason, onSeasonChange, type SeasonMode } from '../../visual/season'
import { PIXEL_FONT_FAMILY, SCREEN_BODY_PX, SCREEN_LABEL_PX, screenTextScale } from '../../visual/screenText'
import { eventBus, type Phase, type IslandIdentity, type IslandEntry, type SceneState, type LighthouseSignal } from '../EventBus'
import { makeTexture } from '../pixels'
import { hash2 } from '../art'
import { createIslandArt, ISLAND_GROUND_KEY, ISLAND_WAVE_FRAMES, WORLD, HOME, TOWER, MAIL, DOCK, SPAWN, BOTTLE, SEASIDE_ENTRY, SEASIDE_RETURN, GARDEN_ENTRY, GARDEN_RETURN, GARDEN_ARCH, ISLAND_GARDEN_PLOTS, TREES, LAMPS, OBSTACLES, landDistance } from '../art/island'
import { IslandTreesController, type LiveTree } from '../art/islandTrees'
import { butterflyFrameName, flowerAtlasKey, miniFlowerFrameName, type ButterflyColor } from '../art/gardenFlowers'
import type { GardenState } from '../../garden/types'
import type { CapsuleFieldTrace } from '../../capsules/types'
import { COTTAGE_KEY, COTTAGE_META } from '../art/cottage'
import { IslandLighting, islandLampStrength } from '../art/islandLighting'
import { IslandFestivalDecor } from '../art/islandFestivalDecor'
import { IslandDecoratorCrew } from '../art/islandDecoratorCrew'
import { WinterSnowWeather } from '../art/winterWeather'
import { FreeRoamRoomClient } from '../rooms/FreeRoamRoomClient'
import { RemoteActorLayer } from '../rooms/RemoteActorLayer'
import { nightWeight } from '../../audio/types'

const PHASE_OVERRIDE = new URLSearchParams(window.location.search).get('phase')

function phaseAtHour(h: number): Phase {
  if (PHASE_OVERRIDE === 'day' || PHASE_OVERRIDE === 'dusk' || PHASE_OVERRIDE === 'night' || PHASE_OVERRIDE === 'dawn') {
    return PHASE_OVERRIDE
  }
  if (h < 5.5 || h >= 20) return 'night'
  if (h < 8) return 'dawn'
  if (h < 16.5) return 'day'
  return 'dusk'
}

interface Interactable { x: number; y: number; label: string; event: 'mailbox' | 'lighthouse' | 'bottle' | 'seaside' | 'interior' | 'garden' }
interface WindLeaf { img: Phaser.GameObjects.Image; originX: number; originY: number; life: number; maxLife: number; drift: number }
interface SmokePuff { img: Phaser.GameObjects.Rectangle; phase: number }
interface WaveRipple { img: Phaser.GameObjects.Image; baseX: number; phase: number; drift: number }
interface GardenButterfly { img: Phaser.GameObjects.Image; color: ButterflyColor; bx: number; by: number; phase: number; speed: number; lastOpen: boolean }

export class IslandScene extends Phaser.Scene {
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private moveInput = { x: 0, y: 0 }
  private destination!: Phaser.GameObjects.Graphics
  private interactionLabel: string | null = null
  private interactionSecondaryLabel: string | null = null
  private interactionTertiaryLabel: string | null = null
  private player!: Phaser.Physics.Arcade.Sprite
  private shadow!: Phaser.GameObjects.Ellipse
  private keys!: Record<string, Phaser.Input.Keyboard.Key>
  private tapTarget: Phaser.Math.Vector2 | null = null
  private panelOpen = false
  private leaving = false
  private spawn = { ...SPAWN }
  private secondTimer = 0
  private audioTimer = 0
  private facingDir: Facing = 'down'
  private walkClock = 0
  private prompt!: Phaser.GameObjects.Container
  private sceneLabels: Phaser.GameObjects.Text[] = []
  private sceneLabelFrames: Array<{ x: number; y: number; lbl: Phaser.GameObjects.Text; bg: Phaser.GameObjects.Graphics }> = []
  private promptText!: Phaser.GameObjects.Text
  private promptBg!: Phaser.GameObjects.Graphics
  private promptZone!: Phaser.GameObjects.Zone
  private promptTarget: Interactable | null = null
  private lighting!: IslandLighting
  private currentHour = 12
  private towerColor = 0xffd98a
  private towerDayBeacon!: Phaser.GameObjects.Rectangle
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private shoreWave!: Phaser.GameObjects.Image
  private waveFrame = 0
  private ripples: WaveRipple[] = []
  private mailboxBadge!: Phaser.GameObjects.Image
  private unreadLetters = 0
  private studyRoofLit = false
  private studyCompanionNote: string | null = null
  private gardenPlotsSprites: Phaser.GameObjects.Image[] = []
  private gardenHint: string | null = null
  private gardenButterflies: GardenButterfly[] = []
  private gardenHasBlooms = false
  private treesCtrl!: IslandTreesController
  private nearbyTree: LiveTree | null = null
  private restingTree: LiveTree | null = null
  private pendingTreeShake: LiveTree | null = null
  private noticedCapsuleTrees = new Set<string>()
  private windLeaves: WindLeaf[] = []
  private chimneySmoke: SmokePuff[] = []
  private season: SeasonMode = 'default'
  private winter = false
  private winterWeather: WinterSnowWeather | null = null
  private festivalDecor: IslandFestivalDecor | null = null
  private decoratorCrew: IslandDecoratorCrew | null = null
  private room?: FreeRoamRoomClient
  private remoteActors?: RemoteActorLayer
  private lastGardenRev = -1
  private lifetime = 0
  private interactables: Interactable[] = [
    { ...MAIL, label: '小屋信箱', event: 'mailbox' },
    { x: TOWER.x, y: TOWER.y + 8, label: '灯塔 · 灯语信号', event: 'lighthouse' },
    { ...BOTTLE, label: '海边漂流瓶', event: 'bottle' },
    { ...SEASIDE_ENTRY, label: '去海边坐一会儿', event: 'seaside' },
    { x: HOME.x, y: HOME.y + 10, label: '回家 · 进屋休息', event: 'interior' },
    { ...GARDEN_ENTRY, label: '海风花圃 · 进园照料', event: 'garden' },
  ]

  constructor() { super('Island') }

  init(entry?: IslandEntry): void {
    this.lifetime++
    this.identity = entry ? { character: entry.character, display: entry.display, account: entry.account, outfit: entry.outfit } : { character: 'bear', display: '小熊' }
    this.spawn = entry?.returnPoint && Number.isFinite(entry.returnPoint.x) && Number.isFinite(entry.returnPoint.y)
      && this.walkable(entry.returnPoint.x, entry.returnPoint.y) ? { ...entry.returnPoint } : { ...SPAWN }
    this.facingDir = 'down'
    this.walkClock = 0
    this.moveInput = { x: 0, y: 0 }
    this.interactionLabel = null
    this.interactionSecondaryLabel = null
    this.interactionTertiaryLabel = null
    this.noticedCapsuleTrees.clear()
    this.promptTarget = null; this.nearbyTree = null; this.restingTree = null; this.pendingTreeShake = null; this.leaving = false
  }

  create(): void {
    this.sceneLabels = []
    this.sceneLabelFrames = []
    this.panelOpen = false; this.tapTarget = null; this.secondTimer = 0; this.audioTimer = 0
    this.ripples = []; this.windLeaves = []; this.chimneySmoke = []; this.gardenPlotsSprites = []; this.gardenButterflies = []; this.gardenHasBlooms = false; this.waveFrame = 0
    this.season = getActiveSeason()
    this.winter = isWinterSeason(this.season)
    this.winterWeather = null
    this.festivalDecor = null
    this.decoratorCrew = null
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height)
    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height)
    createIslandArt(this, this.winter)
    this.add.image(0, 0, ISLAND_GROUND_KEY).setOrigin(0).setDepth(0)
    this.shoreWave = this.add.image(0, 0, 'island-waves-0').setOrigin(0).setDepth(0.5)
    for (const [gx, gy] of ISLAND_GARDEN_PLOTS) {
      const sp = this.add
        .image(gx, gy + 4, GARDEN_FLOWERS_ATLAS, miniFlowerFrameName('sunflower', 'seed'))
        .setOrigin(0.5, 1)
        .setDepth(gy + 1)
        .setVisible(false)
      this.gardenPlotsSprites.push(sp)
    }
    const bfColors: readonly ButterflyColor[] = ['gold', 'pink', 'sky']
    for (let i = 0; i < 3; i++) {
      const color = bfColors[i]
      const bx = 148 + i * 20
      const by = 266 + (i % 2) * 16
      const img = this.add
        .image(bx, by, GARDEN_FLOWERS_ATLAS, butterflyFrameName(color, true))
        .setOrigin(0.5, 0.5)
        .setDepth(320)
        .setAlpha(0)
      this.gardenButterflies.push({ img, color, bx, by, phase: i * 2.1, speed: 0.0014 + i * 0.00025, lastOpen: true })
    }
    this.placeScenery()
    this.setupLights()
    if (this.winter) this.winterWeather = new WinterSnowWeather(this)
    this.shadow = this.add.ellipse(this.spawn.x, this.spawn.y - 1, 12, 4, this.winter ? 0x6486ac : 0x345b40, .24).setDepth(1)
    this.player = this.physics.add.sprite(this.spawn.x, this.spawn.y, characterAtlasKey(this.identity.outfit), actorFrame(this.identity.character, 'down')).setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
    this.player.setSize(CHARACTER_FOOT.width, CHARACTER_FOOT.height).setOffset(CHARACTER_FOOT.offsetX, CHARACTER_FOOT.offsetY).setCollideWorldBounds(true)
    this.cameras.main.startFollow(this.player, true, 0.18, 0.18, 0, 65)
    this.fitZoom()
    this.destination = this.add.graphics().setDepth(2).setVisible(false)
    this.destination.lineStyle(1, 0xfdf6e9).strokeEllipse(0, 0, 14, 7).lineStyle(1, 0x8a5a38).strokeEllipse(0, 0, 18, 11)
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,R,F') as Record<string, Phaser.Input.Keyboard.Key>
    this.input.keyboard!.enabled = true
    this.input.keyboard!.enableGlobalCapture()
    this.input.keyboard!.resetKeys()
    const onPointer = (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (this.panelOpen || this.leaving || objects.length) return
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      if (!this.walkable(world.x, world.y)) return
      this.restingTree = null
      this.pendingTreeShake = null
      this.tapTarget = new Phaser.Math.Vector2(world.x, world.y)
      this.destination.setPosition(world.x, world.y + 5).setVisible(true)
    }
    this.input.on('pointerdown', onPointer)
    this.promptBg = this.add.graphics()
    this.promptText = this.add.text(0, 0, '', {
      fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_BODY_PX, color: '#3b2117', resolution: 3,
    }).setOrigin(.5)
    this.promptZone = this.add.zone(0, 0, 170, 44).setInteractive({ useHandCursor: true })
    const onPrompt = () => this.tryInteract()
    this.promptZone.on('pointerdown', onPrompt)
    this.prompt = this.add.container(0, 0, [this.promptBg, this.promptText, this.promptZone]).setDepth(9000).setVisible(false).setScale(screenTextScale(this.cameras.main.zoom))
    const onMove = (input: { x: number; y: number }) => {
      this.moveInput = this.panelOpen || this.leaving ? { x: 0, y: 0 } : input
      if (input.x || input.y) {
        this.tapTarget = null
        this.pendingTreeShake = null
        this.restingTree = null
      }
    }
    const onInteract = () => this.tryInteract()
    const onInteractSecondary = () => this.trySecondaryInteract()
    const onInteractTertiary = () => this.tryTertiaryInteract()
    const onInteractionState = () => this.updatePrompt(true)
    const onOpen = () => {
      this.panelOpen = true; this.clearInput(); this.prompt.setVisible(false)
      this.input.keyboard!.enabled = false
      this.input.keyboard!.disableGlobalCapture()
    }
    const onClose = () => {
      this.panelOpen = false; this.clearInput()
      if (!this.leaving) { this.input.keyboard!.enabled = true; this.input.keyboard!.enableGlobalCapture() }
    }
    const onBlur = () => this.clearInput()
    const onVisibility = () => { if (document.hidden) this.clearInput() }
    const onIdentity = (identity: IslandIdentity) => { this.identity = { ...identity } }
    const onLighthouse = (signal: LighthouseSignal) => { this.applyLighthouseColor(signal.color) }
    const onMailboxUnread = ({ count }: { count: number }) => {
      this.unreadLetters = Math.max(0, count)
      this.mailboxBadge?.setVisible(this.unreadLetters > 0)
      this.updatePrompt(true)
    }
    const onStudyRoof = ({ lit, companionFocusing, companionName }: { lit: boolean; companionFocusing?: boolean; companionName?: string }) => {
      this.studyRoofLit = lit
      this.studyCompanionNote = companionFocusing && companionName ? `${companionName}正在阁楼自习` : null
      this.syncLighting(this.time.now, true)
      this.updatePrompt(true)
    }
    const onGardenState = (state: GardenState) => {
      for (let i = 0; i < this.gardenPlotsSprites.length; i++) {
        const sp = this.gardenPlotsSprites[i]
        const plot = state.plots[i]
        if (!plot || plot.stage === 'empty' || !plot.flower_id) {
          sp.setVisible(false)
          continue
        }
        const frame = miniFlowerFrameName(plot.flower_id, plot.stage, plot.stage === 'bloom' && plot.co_nurtured)
        sp.setTexture(flowerAtlasKey(plot.flower_id, plot.stage), frame).setVisible(true)
      }
      this.gardenHasBlooms = state.stats.blooming_count > 0 || state.plots.some(p => p.stage === 'bud' || p.stage === 'bloom')
      if (state.stats.unopened_bouquets > 0) this.gardenHint = `${state.stats.unopened_bouquets} 束新花待拆`
      else if (state.stats.blooming_count > 0) this.gardenHint = `${state.stats.blooming_count} 朵盛开中`
      else this.gardenHint = null
      this.updatePrompt(true)
    }
    const onCapsuleField = ({ traces }: { traces: CapsuleFieldTrace[] }) => {
      this.treesCtrl?.syncCapsuleTraces(traces)
      const activeIds = new Set(traces.map((t) => t.tree_id))
      for (const id of [...this.noticedCapsuleTrees]) {
        if (!activeIds.has(id)) this.noticedCapsuleTrees.delete(id)
      }
      this.updatePrompt(true)
    }
    const onScene = (state: SceneState) => {
      if (state.scene !== 'island' || !state.transitioning) return
      this.leaving = true; this.clearInput(); this.promptTarget = null; this.prompt.setVisible(false)
      this.room?.dispose(); this.room = undefined
      this.input.keyboard!.enabled = false; this.input.keyboard!.disableGlobalCapture()
    }
    this.game.events.on('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    eventBus.on('MOVE_INPUT', onMove); eventBus.on('INTERACT', onInteract); eventBus.on('INTERACT_SECONDARY', onInteractSecondary); eventBus.on('INTERACT_TERTIARY', onInteractTertiary)
    eventBus.on('INTERACTION_REQUEST_STATE', onInteractionState)
    eventBus.on('PANEL_OPENED', onOpen); eventBus.on('PANEL_CLOSED', onClose)
    eventBus.on('IDENTITY_CHANGED', onIdentity); eventBus.on('SCENE_CHANGED', onScene)
    eventBus.on('LIGHTHOUSE_UPDATED', onLighthouse)
    eventBus.on('MAILBOX_UNREAD_CHANGED', onMailboxUnread)
    eventBus.on('STUDY_ROOF_STATUS', onStudyRoof)
    eventBus.on('GARDEN_STATE_UPDATED', onGardenState)
    eventBus.on('CAPSULE_FIELD_UPDATED', onCapsuleField)
    const offSeason = onSeasonChange(() => {
      if (this.leaving || !this.scene.isActive()) return
      if (getActiveSeason() !== this.season) {
        this.scene.restart({
          ...this.identity,
          returnPoint: { x: this.player.x, y: this.player.y },
        })
      }
    })
    this.scale.on('resize', this.fitZoom, this)
    let disposed = false
    const cleanup = () => {
      if (disposed) return
      disposed = true; this.leaving = true; this.clearInput()
      this.room?.dispose(); this.room = undefined
      this.remoteActors?.destroy(); this.remoteActors = undefined
      offSeason()
      this.winterWeather?.destroy()
      this.winterWeather = null
      this.festivalDecor?.destroy()
      this.festivalDecor = null
      this.decoratorCrew?.destroy()
      this.decoratorCrew = null
      eventBus.off('PANEL_OPENED', onOpen); eventBus.off('PANEL_CLOSED', onClose)
      eventBus.off('IDENTITY_CHANGED', onIdentity); eventBus.off('SCENE_CHANGED', onScene)
      eventBus.off('LIGHTHOUSE_UPDATED', onLighthouse)
      eventBus.off('MAILBOX_UNREAD_CHANGED', onMailboxUnread)
      eventBus.off('STUDY_ROOF_STATUS', onStudyRoof)
      eventBus.off('GARDEN_STATE_UPDATED', onGardenState)
      eventBus.off('CAPSULE_FIELD_UPDATED', onCapsuleField)
      this.scale.off('resize', this.fitZoom, this)
      this.game.events.off('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      eventBus.off('MOVE_INPUT', onMove); eventBus.off('INTERACT', onInteract); eventBus.off('INTERACT_SECONDARY', onInteractSecondary); eventBus.off('INTERACT_TERTIARY', onInteractTertiary)
      eventBus.off('INTERACTION_REQUEST_STATE', onInteractionState)
      this.input.off('pointerdown', onPointer); this.promptZone.off('pointerdown', onPrompt)
      this.treesCtrl?.destroy()
      eventBus.emit('INTERACTION_CHANGED', { label: null, secondaryLabel: null, tertiaryLabel: null })
      this.input.keyboard!.removeCapture(Object.values(this.keys).map(key => key.keyCode))
      this.input.keyboard!.disableGlobalCapture()
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    this.updateDayNight()
    this.updateAudioContext()
    const lifetime = this.lifetime
    this.lastGardenRev = -1
    this.remoteActors = new RemoteActorLayer(this, {
      selfAccount: () => this.identity.account ?? this.identity.character,
      fallbackSpawn: () => ({ x: SPAWN.x, y: SPAWN.y, facing: 'down' }),
      depthForY: (y) => y,
      shadowDepth: 1,
      shadowColor: this.winter ? 0x6486ac : 0x345b40,
      shadowAlpha: 0.24,
      reducedMotion: () => this.reducedMotion.matches,
    })
    this.room = new FreeRoamRoomClient({
      room: 'island',
      account: this.identity.account ?? this.identity.character,
      initialPosition: () => ({ x: this.player.x, y: this.player.y, facing: this.facingDir }),
      onStatus: (view) => {
        if (lifetime !== this.lifetime || this.leaving) return
        if (view.state === 'expired') {
          this.room?.dispose()
          eventBus.emit('SESSION_EXPIRED', {})
          return
        }
        if (view.state !== 'connected') this.remoteActors?.clear()
      },
      onSnapshot: (snapshot) => {
        if (lifetime !== this.lifetime || this.leaving) return
        this.remoteActors?.syncMembers(snapshot.members)
        if (typeof snapshot.garden_rev === 'number') {
          if (this.lastGardenRev >= 0 && snapshot.garden_rev > this.lastGardenRev) {
            eventBus.emit('GARDEN_REFRESH_REQUEST', {})
          }
          this.lastGardenRev = snapshot.garden_rev
        }
      },
      onMemberPos: (pos) => {
        if (lifetime !== this.lifetime || this.leaving) return
        this.remoteActors?.applyPos(pos)
      },
    })
    this.room.start()
    if (!this.reducedMotion.matches) this.cameras.main.fadeIn(280)
    eventBus.emit('SCENE_READY', { scene: 'island', identity: { ...this.identity } })
    eventBus.emit('GARDEN_REQUEST_STATE', {})
    eventBus.emit('CAPSULE_REQUEST_FIELD', {})
  }

  private clearInput(): void {
    this.moveInput = { x: 0, y: 0 }; this.tapTarget = null
    if (this.player?.active && this.player.body) this.player.setVelocity(0, 0)
    this.destination?.setVisible(false)
    this.input.keyboard?.resetKeys()
  }

  private fitZoom(): void {
    this.clearInput()
    // 整数倍清晰像素；手机保持人物可读。
    // 可视区域（视口÷zoom）任一轴超出 640×480 世界纹理，就会在超出侧露出
    // 无波纹的平底背景色 #3f6f9e（看起来是一块突兀的蓝色空白）。
    const { width, height } = this.scale.gameSize
    this.cameras.main.setZoom(worldZoom(width, height))
    const scale = screenTextScale(this.cameras.main.zoom)
    this.prompt?.setScale(scale); this.sceneLabels.forEach(label => label.setScale(scale))
    this.decoratorCrew?.syncZoom(this.cameras.main.zoom)
    this.syncLabelFrames(scale)
  }

  private syncLabelFrames(scale = screenTextScale(this.cameras.main.zoom)): void {
    for (const item of this.sceneLabelFrames) {
      const w = item.lbl.width * scale
      const h = item.lbl.height * scale
      item.bg.clear()
        .fillStyle(0x52311c).fillRect(Math.round(item.x - w / 2 - 1), Math.round(item.y - h / 2 - 1), Math.round(w + 2), Math.round(h + 2))
    }
  }

  private placeScenery(): void {
    const shadowCol = this.winter ? 0x6486ac : 0x345b40
    const shadowAlpha = this.winter ? .25 : .20
    const object = (x: number, y: number, key: string, width: number, ox = .5, oy = 1) => {
      this.add.ellipse(x + 5, y + 1, width, 9, shadowCol, shadowAlpha).setDepth(1)
      return this.add.image(x, y, key).setOrigin(ox, oy).setDepth(y)
    }
    object(HOME.x, HOME.y, this.winter ? WINTER_ISLAND_KEYS.cottage : COTTAGE_KEY, 114, .5, COTTAGE_META.anchorY / COTTAGE_META.height)
    // 西侧海风花圃北侧缩微原木玫瑰花棚拱门（冬季自动切为冬日松枝红果覆雪花棚）
    this.add.image(GARDEN_ARCH.x, GARDEN_ARCH.y, this.winter ? WINTER_ISLAND_KEYS.gardenArch : 'island-garden-arch-v4').setOrigin(.5, 1).setDepth(GARDEN_ARCH.y)
    for (let i = 0; i < (this.winter ? 4 : 3); i++) {
      const puff = this.add.rectangle(
        HOME.x + COTTAGE_META.chimneyTop.dx,
        HOME.y + COTTAGE_META.chimneyTop.dy,
        3,
        3,
        0xfdf6e9,
        0,
      ).setDepth(HOME.y + 1)
      this.chimneySmoke.push({ img: puff, phase: i / (this.winter ? 4 : 3) })
    }
    object(TOWER.x, TOWER.y, this.winter ? WINTER_ISLAND_KEYS.lighthouse : 'lighthouse-v3', 48, .5, 108 / 116)
    // Daytime subtle beacon tint inside lighthouse lantern glass
    this.towerDayBeacon = this.add.rectangle(TOWER.x, TOWER.y - 84, 12, 13, this.towerColor, .28).setDepth(TOWER.y + 0.5)
    // 百年古树（含冬季覆雪版）与全岛 18 棵可摇动大树
    this.treesCtrl = new IslandTreesController(this, (tree) => this.handleTreeTap(tree), this.winter)
    // Summer gentle drifting leaves (winter uses dedicated WinterSnowWeather)
    if (!this.winter) {
      for (let i = 0; i < 6; i++) {
        const [tx, ty] = TREES[(i * 3 + 1) % TREES.length]
        const leaf = this.add.image(tx, ty - 34, 'wind-leaf-v4').setDepth(4200).setAlpha(0)
        this.windLeaves.push({ img: leaf, originX: tx, originY: ty - 34, life: i * 1600, maxLife: 7200 + (i % 3) * 1400, drift: 0.7 + (i % 3) * 0.25 })
      }
    }
    object(MAIL.x, MAIL.y, this.winter ? WINTER_ISLAND_KEYS.mailbox : PROP_KEYS.mailbox, 19)
    this.mailboxBadge = this.add.image(MAIL.x, MAIL.y - 35, PROP_KEYS.mailboxUnread)
      .setOrigin(0.5, 1)
      .setDepth(MAIL.y + 8)
      .setVisible(this.unreadLetters > 0)
    object(398, 241, this.winter ? WINTER_ISLAND_KEYS.bench : PROP_KEYS.bench, 42)
    // 第一波 180 天半年初雪纪念：古树前、长椅后上方雪地立起 180 DAYS 雕花橡木横幅牌楼（方案 A）
    if (this.season === 'winter') {
      this.add.ellipse(398, 217, 74, 8, 0x6486ac, 0.22).setDepth(1)
      this.add.image(398, 218, WINTER_ISLAND_KEYS.anniv180Banner).setOrigin(0.5, 1).setDepth(218)
    }
    LAMPS.forEach(([x, y]) => object(x, y, this.winter ? WINTER_ISLAND_KEYS.lantern : PROP_KEYS.lantern, 12))
    object(BOTTLE.x, BOTTLE.y, PROP_KEYS.bottle, 11)
    object(SEASIDE_ENTRY.x, SEASIDE_ENTRY.y, PROP_KEYS.seasideWaymark, 20)
    this.add.image(SEASIDE_ENTRY.x + 19, SEASIDE_ENTRY.y + 2, PROP_KEYS.seasideCushion).setOrigin(.5, 1).setDepth(2)
    this.add.image(SEASIDE_ENTRY.x + 31, SEASIDE_ENTRY.y - 7, PROP_KEYS.seasideShell).setDepth(2)
    this.sceneLabels.push(this.add.text(SEASIDE_ENTRY.x, SEASIDE_ENTRY.y - 13, '看海', {
      fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_LABEL_PX, color: '#fffaf0', resolution: 3,
    }).setOrigin(.5).setDepth(SEASIDE_ENTRY.y + 1))
    // 位置标识统一使用 ArkPixel 像素字 + 精致雕花橡木像素底框，并在字体加载完成后重绘一次确保无回退。
    for (const [x, y, text] of [
      [HOME.x, 254, '我们的家'],
      [166, 323, '海风花圃'],
      [TOWER.x, 277, '灯语灯塔'],
    ] as const) {
      const lbl = this.add.text(x, y, text, {
        fontFamily: PIXEL_FONT_FAMILY, fontSize: SCREEN_LABEL_PX, color: '#3b2117',
        backgroundColor: '#f8e6c2', padding: { x: 5, y: 2 }, resolution: 3,
      }).setOrigin(.5).setDepth(3)
      const bg = this.add.graphics().setDepth(2.5)
      this.sceneLabelFrames.push({ x, y, lbl, bg })
      this.sceneLabels.push(lbl)
    }
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.load('16px ArkPixel').then(() => {
        if (!this.scene.isActive()) return
        this.sceneLabels.forEach((lbl) => lbl.setFontFamily(PIXEL_FONT_FAMILY))
        this.syncLabelFrames()
        this.decoratorCrew?.syncZoom(this.cameras.main.zoom)
        this.promptText?.setFontFamily(PIXEL_FONT_FAMILY)
      }).catch(() => {})
    }
    if (this.season === 'winter_prep' || this.season === 'christmas') {
      this.festivalDecor = new IslandFestivalDecor(this, this.season)
      this.decoratorCrew = new IslandDecoratorCrew(this, this.season)
    }
    makeTexture(this, 'ripple-v4-0', ['....ww......', '..ww..ww....', 'ww......wwww'], { w: '#b4d7df' })
    makeTexture(this, 'ripple-v4-1', ['..ww....ww..', '....wwww....', '..ww........'], { w: '#d6ebf0' })
    makeTexture(this, 'ripple-v4-2', ['......ww....', '....ww..ww..', '........ww..'], { w: '#9ac6d8' })
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(hash2(i, 31) * WORLD.width), y = Math.floor(hash2(i, 34) * WORLD.height)
      if (landDistance(x, y) < 1.14) continue
      const img = this.add.image(x, y, `ripple-v4-${i % 3}`).setAlpha(.72).setDepth(0.8)
      this.ripples.push({ img, baseX: x, phase: i * 0.91, drift: 2.5 + (i % 3) * 1.5 })
    }
  }

  private setupLights(): void {
    this.lighting = new IslandLighting(this, this.towerColor, this.season)
  }

  private applyLighthouseColor(hex: string): void {
    const parsed = Number.parseInt(hex.replace('#', ''), 16)
    if (!Number.isFinite(parsed)) return
    this.towerColor = parsed
    this.towerDayBeacon?.setFillStyle(parsed, .32)
    this.lighting?.setTowerColor(parsed)
    this.syncLighting(this.time.now, true)
  }

  private syncLighting(timeMs: number, force = false): void {
    this.lighting?.update({
      hour: this.currentHour,
      timeMs,
      towerColor: this.towerColor,
      studyRoofLit: this.studyRoofLit,
      reducedMotion: this.reducedMotion.matches,
    }, force)
  }

  update(time: number, delta: number): void {
    if (!this.player?.active) return
    let dx = 0, dy = 0
    if (!this.panelOpen && !this.leaving) {
      dx = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown)
      dy = Number(this.keys.S.isDown || this.keys.DOWN.isDown) - Number(this.keys.W.isDown || this.keys.UP.isDown)
      if (!dx && !dy) { dx = this.moveInput.x; dy = this.moveInput.y }
      if (dx || dy) {
        this.tapTarget = null
        this.pendingTreeShake = null
        this.restingTree = null
      } else if (this.tapTarget) {
        dx = this.tapTarget.x - this.player.x; dy = this.tapTarget.y - this.player.y
        if (Math.hypot(dx, dy) < 2.5) {
          this.tapTarget = null; dx = 0; dy = 0
          if (this.pendingTreeShake) {
            const targetTree = this.pendingTreeShake
            this.pendingTreeShake = null
            this.shakeTree(targetTree)
          }
        }
      }
    }
    this.player.setVelocity(0, 0)
    const norm = Math.hypot(dx, dy)
    let moved = false
    if (norm > 0.01) {
      const dt = Math.min(50, delta) / 1000
      const step = this.tapTarget ? Math.min(norm, 74 * dt) : 74 * dt
      const nx = Phaser.Math.Clamp(this.player.x + (dx / norm) * step, 8, WORLD.width - 8)
      const ny = Phaser.Math.Clamp(this.player.y + (dy / norm) * step, 8, WORLD.height - 8)
      // Predictive axial sliding: glides smoothly along trees/house/shore with zero bounce-back jitter
      if (this.walkable(nx, ny)) {
        this.player.setPosition(nx, ny); moved = true
      } else if (Math.abs(nx - this.player.x) > 0.02 && this.walkable(nx, this.player.y)) {
        this.player.setPosition(nx, this.player.y); moved = true
      } else if (Math.abs(ny - this.player.y) > 0.02 && this.walkable(this.player.x, ny)) {
        this.player.setPosition(this.player.x, ny); moved = true
      } else if (this.tapTarget) {
        this.tapTarget = null
      }
      this.facingDir = pickFacing(this.facingDir, dx, dy)
    }
    if (moved) this.walkClock += Math.min(50, delta)
    else this.walkClock = 0
    this.player.setDepth(this.player.y)
    const spriteFrame = this.restingTree
      ? `${this.identity.character}-sit-down`
      : actorFrame(this.identity.character, this.facingDir, !this.reducedMotion.matches && moved, this.walkClock)
    this.player.setTexture(characterAtlasKey(this.identity.outfit), spriteFrame).setFlipX(false)
    this.destination.setVisible(!!this.tapTarget && !this.panelOpen && !this.leaving)
    this.shadow.setPosition(this.player.x, this.player.y - 1)
    this.room?.sendPosition(this.player.x, this.player.y, this.facingDir, moved)
    this.remoteActors?.update(Math.min(50, delta))
    if (this.reducedMotion.matches) {
      if (this.waveFrame !== 0) {
        this.waveFrame = 0
        this.shoreWave.setTexture('island-waves-0')
      }
      for (const r of this.ripples) {
        r.img.setX(r.baseX).setAlpha(0.7)
      }
      if (this.mailboxBadge?.visible) this.mailboxBadge.setY(MAIL.y - 33)
    } else {
      const nextWave = Math.floor(time / 270) % ISLAND_WAVE_FRAMES
      if (nextWave !== this.waveFrame) {
        this.waveFrame = nextWave
        this.shoreWave.setTexture(`island-waves-${nextWave}`)
      }
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i]
        const frame = Math.floor((time + i * 211) / 520) % 3
        r.img.setTexture(`ripple-v4-${frame}`)
        r.img.setX(Math.round(r.baseX + Math.sin(time * 0.00095 + r.phase) * r.drift))
        r.img.setAlpha(0.48 + (Math.sin(time * 0.0018 + r.phase) * 0.5 + 0.5) * 0.4)
      }
      if (this.mailboxBadge?.visible) {
        this.mailboxBadge.setY(MAIL.y - 33 - (Math.floor(time / 440) % 2) * 2)
      }
    }
    // 百年古树 + 全岛大树风摆、摇树回弹、落叶/橡果/惊鸟/萤火虫彩蛋
    this.treesCtrl?.update(time, delta, this.currentHour, this.restingTree?.id ?? null, this.reducedMotion.matches)
    // Coastal occasional drifting leaves + chimney smoke + garden butterflies
    if (!this.reducedMotion.matches) {
      for (const lf of this.windLeaves) {
        lf.life = (lf.life + delta) % lf.maxLife
        const p = lf.life / lf.maxLife
        if (p < 0.42) {
          const t = p / 0.42
          lf.img.setPosition(lf.originX + t * 28 * lf.drift + Math.sin(t * 7) * 3, lf.originY + t * 24)
          lf.img.setAlpha(Math.sin(t * Math.PI) * 0.85).setRotation(t * 2.4)
        } else {
          lf.img.setAlpha(0)
        }
      }
      const cx0 = HOME.x + COTTAGE_META.chimneyTop.dx
      const cy0 = HOME.y + COTTAGE_META.chimneyTop.dy
      for (const puff of this.chimneySmoke) {
        const t = ((time * 0.00016 + puff.phase) % 1 + 1) % 1
        const size = t < 0.45 ? 3 : 4
        puff.img
          .setPosition(Math.round(cx0 + t * 9 + Math.sin(t * 6) * 1.5), Math.round(cy0 - t * 18))
          .setSize(size, size)
          .setAlpha(Math.sin(t * Math.PI) * 0.48)
      }
      // 主岛花圃花株海风微摆 + 白天/黄昏花间蝴蝶
      for (let i = 0; i < this.gardenPlotsSprites.length; i++) {
        const sp = this.gardenPlotsSprites[i]
        if (sp.visible) sp.setRotation(Math.sin(time * 0.0022 + i * 0.9) * 0.045)
      }
      const butterflyVis = !this.winter && this.currentHour >= 7 && this.currentHour <= 18.8 ? (this.gardenHasBlooms ? 0.92 : 0.6) : 0
      for (const bf of this.gardenButterflies) {
        if (butterflyVis <= 0) {
          bf.img.setAlpha(0)
          continue
        }
        const t = time * bf.speed + bf.phase
        const x = bf.bx + Math.sin(t) * 14 + Math.cos(t * 0.6) * 6
        const y = bf.by + Math.cos(t * 1.35) * 9
        const open = Math.sin(time * 0.02 + bf.phase) > 0
        if (open !== bf.lastOpen) {
          bf.lastOpen = open
          bf.img.setFrame(butterflyFrameName(bf.color, open))
        }
        bf.img.setPosition(Math.round(x), Math.round(y - (open ? 1 : 0))).setAlpha(butterflyVis)
      }
    } else {
      for (const puff of this.chimneySmoke) puff.img.setAlpha(0)
      for (const sp of this.gardenPlotsSprites) sp.setRotation(0)
      for (const bf of this.gardenButterflies) bf.img.setAlpha(0)
    }
    this.winterWeather?.update(time, delta, this.currentHour, this.reducedMotion.matches)
    this.festivalDecor?.update(time, islandLampStrength(this.currentHour), this.reducedMotion.matches)
    this.decoratorCrew?.update(time, this.player.x, this.player.y, this.reducedMotion.matches)
    this.syncLighting(time)
    this.updatePrompt()
    if (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) this.tryInteract()
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.trySecondaryInteract()
    if (Phaser.Input.Keyboard.JustDown(this.keys.F)) this.tryTertiaryInteract()
    this.secondTimer += delta
    if (this.secondTimer > 1000) { this.secondTimer = 0; this.updateDayNight() }
    this.audioTimer += delta
    if (this.audioTimer > 250) { this.audioTimer = 0; this.updateAudioContext() }
  }

  private updateAudioContext(): void {
    const shore = Phaser.Math.Clamp((landDistance(this.player.x, this.player.y) - .62) / .34, 0, 1)
    const nearestTree = Math.min(...TREES.map(([x, y]) => Math.hypot(this.player.x - x, this.player.y - y)))
    const now = new Date(), hour = now.getHours() + now.getMinutes() / 60, phase = phaseAtHour(hour)
    eventBus.emit('AUDIO_CONTEXT', {
      scene: 'island', shore, grove: Phaser.Math.Clamp(1 - nearestTree / 80, 0, 1),
      phase, night: PHASE_OVERRIDE ? ({ day: 0, dawn: .5, dusk: .4, night: 1 }[phase]) : nightWeight(hour),
    })
  }

  private walkable(x: number, y: number): boolean {
    const onDock = x > DOCK.left + 4 && x < DOCK.right - 4 && y >= DOCK.top - 8 && y < DOCK.bottom - 6
    if (!onDock && landDistance(x, y - 1) > .967) return false
    return !OBSTACLES.some(o => x + 4 > o.x && x - 4 < o.x + o.w && y > o.y && y - 4 < o.y + o.h)
  }
  private shakeTree(tree: LiveTree): void {
    const didShake = this.treesCtrl?.shake(tree, this.time.now, this.currentHour, this.reducedMotion.matches)
    if (!didShake) return
    const trace = this.treesCtrl?.getTrace(tree.id)
    if (trace && !trace.is_mine) {
      this.treesCtrl.emitRootGlint(tree, this.reducedMotion.matches)
      eventBus.emit('TREE_SFX', { kind: 'chime' })
      if (!this.noticedCapsuleTrees.has(tree.id)) {
        this.noticedCapsuleTrees.add(tree.id)
        eventBus.emit('TREE_WHISPER', { text: '落叶拂过树根，泥土间似露出了一角小铁盒…' })
      }
      this.updatePrompt(true)
    }
  }

  private handleTreeTap(tree: LiveTree): void {
    if (this.panelOpen || this.leaving) return
    const dist = Math.hypot(tree.x - this.player.x, tree.y - this.player.y)
    const reach = tree.kind === 'ancient' ? 60 : 36
    if (dist <= reach) {
      this.shakeTree(tree)
      return
    }
    const seat = this.treesCtrl.shadeSeatFor(tree)
    if (!this.walkable(seat.x, seat.y)) return
    this.restingTree = null
    this.pendingTreeShake = tree
    this.tapTarget = new Phaser.Math.Vector2(seat.x, seat.y)
    this.destination.setPosition(seat.x, seat.y + 5).setVisible(true)
  }

  private updatePrompt(force = false): void {
    this.promptTarget = this.leaving ? null : this.interactables
      .filter(it => Math.hypot(it.x - this.player.x, it.y - this.player.y) < 34)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0] ?? null
    this.nearbyTree = this.leaving || this.promptTarget
      ? null
      : this.restingTree ?? this.treesCtrl?.findNearby(this.player.x, this.player.y) ?? null

    let label: string | null = null
    let secondaryLabel: string | null = null
    let tertiaryLabel: string | null = null
    if (!this.panelOpen) {
      if (this.promptTarget) {
        label = this.promptTarget.event === 'mailbox' && this.unreadLetters > 0
          ? `${this.promptTarget.label} · ${this.unreadLetters} 封未拆`
          : this.promptTarget.event === 'interior' && this.studyCompanionNote
            ? `回家 · ${this.studyCompanionNote}`
            : this.promptTarget.event === 'garden' && this.gardenHint
              ? `海风花圃 · ${this.gardenHint}`
              : this.promptTarget.label
      } else if (this.nearbyTree) {
        const trace = this.treesCtrl?.getTrace(this.nearbyTree.id)
        const isNoticedSurprise = Boolean(trace && !trace.is_mine && this.noticedCapsuleTrees.has(this.nearbyTree.id))
        const isMineBuried = Boolean(trace && trace.is_mine)
        const isAncient = this.nearbyTree.kind === 'ancient'

        if (isNoticedSurprise) {
          label = '拨开树根看看'
        } else {
          label = isAncient ? '摇一摇古树' : '摇一摇树'
        }
        secondaryLabel = this.restingTree ? '起身走走' : (isAncient ? '树荫下乘凉' : '靠树乘凉')
        if (!isNoticedSurprise) {
          if (isAncient) {
            tertiaryLabel = isMineBuried ? '我的胶囊 · 时光匣' : '时间胶囊 · 时光匣'
          } else {
            tertiaryLabel = isMineBuried ? '查看已埋胶囊' : '埋藏时间胶囊'
          }
        }
      }
    }

    if (
      label !== this.interactionLabel ||
      secondaryLabel !== this.interactionSecondaryLabel ||
      tertiaryLabel !== this.interactionTertiaryLabel ||
      force
    ) {
      this.interactionLabel = label
      this.interactionSecondaryLabel = secondaryLabel
      this.interactionTertiaryLabel = tertiaryLabel
      eventBus.emit('INTERACTION_CHANGED', { label, secondaryLabel, tertiaryLabel })
    }
    // 靠近树木不显示头顶悬浮气泡提示，保持海岛画面干净；交互通过底部按钮、点击树或按键触发。
    const anchor = this.promptTarget
    this.prompt.setVisible(!!anchor && !this.panelOpen)
    if (!anchor || !label) return
    const compactScreen = this.scale.gameSize.width <= 680
    const promptLine = compactScreen ? label : `${label}  ·  E / 轻点`
    this.promptText.setText(promptLine)
    const width = this.promptText.width + 20
    this.promptZone.setSize(width + 4, 42)
    this.promptBg.clear()
      .fillStyle(0x4a2918).fillRect(-width / 2 - 2, -20, width + 4, 40)
      .fillStyle(0x8a5a38).fillRect(-width / 2 - 1, -19, width + 2, 38)
      .fillStyle(0xfdf6e9).fillRect(-width / 2, -18, width, 36)
      .fillTriangle(-4, 18, 4, 18, 0, 23)
    const view = this.cameras.main.worldView
    const halfWorldW = ((width + 4) * this.prompt.scaleX) / 2
    const minX = view.left + halfWorldW + 6
    const maxX = view.right - halfWorldW - 6
    const clampedX = minX <= maxX ? Phaser.Math.Clamp(anchor.x, minX, maxX) : anchor.x
    this.prompt.setPosition(clampedX, anchor.y - 44)
  }

  private tryInteract(): void {
    if (this.panelOpen || this.leaving) return
    if (this.promptTarget) {
      this.restingTree = null
      if (this.promptTarget.event === 'mailbox') eventBus.emit('OPEN_MAILBOX', { unread: 0 })
      else if (this.promptTarget.event === 'lighthouse') eventBus.emit('OPEN_LIGHTHOUSE', {})
      else if (this.promptTarget.event === 'bottle') eventBus.emit('OPEN_BOTTLE', { id: 'shore' })
      else if (this.promptTarget.event === 'interior') eventBus.emit('TRAVEL_REQUEST', { from: 'island', to: 'interior', returnPoint: { x: HOME.x, y: HOME.y + 16 } })
      else if (this.promptTarget.event === 'garden') eventBus.emit('TRAVEL_REQUEST', { from: 'island', to: 'garden', returnPoint: { ...GARDEN_RETURN } })
      else eventBus.emit('TRAVEL_REQUEST', { from: 'island', to: 'seaside', returnPoint: { ...SEASIDE_RETURN } })
      return
    }
    if (!this.nearbyTree) return
    const trace = this.treesCtrl?.getTrace(this.nearbyTree.id)
    if (trace && !trace.is_mine && this.noticedCapsuleTrees.has(this.nearbyTree.id)) {
      eventBus.emit('OPEN_CAPSULE_INSPECT', {
        treeId: this.nearbyTree.id,
        treeName: this.nearbyTree.name,
        viaDig: false,
      })
      return
    }
    this.shakeTree(this.nearbyTree)
  }

  private trySecondaryInteract(): void {
    if (this.panelOpen || this.leaving) return
    if (this.restingTree) {
      this.restingTree = null
      this.updatePrompt(true)
      return
    }
    if (!this.nearbyTree) return
    const seat = this.treesCtrl.shadeSeatFor(this.nearbyTree)
    if (this.nearbyTree.kind === 'ancient') {
      eventBus.emit('TRAVEL_REQUEST', {
        from: 'island',
        to: 'grove',
        returnPoint: this.walkable(seat.x, seat.y) ? { x: seat.x, y: seat.y } : { x: 382, y: 204 },
      })
      return
    }
    if (!this.walkable(seat.x, seat.y)) return
    this.tapTarget = null
    this.pendingTreeShake = null
    this.player.setPosition(seat.x, seat.y)
    this.facingDir = 'down'
    this.restingTree = this.nearbyTree
    this.shakeTree(this.nearbyTree)
    this.updatePrompt(true)
  }

  private tryTertiaryInteract(): void {
    if (this.panelOpen || this.leaving || !this.nearbyTree) return
    const tree = this.nearbyTree
    const trace = this.treesCtrl?.getTrace(tree.id)
    const isAncient = tree.kind === 'ancient'
    if (trace && !trace.is_mine && !isAncient) {
      eventBus.emit('OPEN_CAPSULE_INSPECT', {
        treeId: tree.id,
        treeName: tree.name,
        viaDig: true,
      })
      return
    }
    eventBus.emit('OPEN_CAPSULE_BURY', {
      treeId: tree.id,
      treeName: tree.name,
      isAncient,
      hasMine: Boolean(trace && trace.is_mine),
    })
  }
  private updateDayNight(): void {
    const now = new Date(), h = now.getHours() + now.getMinutes() / 60, phase = phaseAtHour(h)
    this.currentHour = PHASE_OVERRIDE ? ({ day: 12, dusk: 18.2, dawn: 6.5, night: 22 }[phase]) : h
    this.syncLighting(this.time.now, true)
    eventBus.emit('DAY_TICK', { time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, phase })
  }
}
