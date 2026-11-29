import Phaser from 'phaser'
import { nightWeight } from '../../audio/types'
import { CHARACTER_ATLAS, CHARACTER_ORIGIN, actorFrame, type Facing } from '../../visual/artV2'
import type { FlowerId, GardenPlotState, GardenState } from '../../garden/types'
import { eventBus, type IslandIdentity, type Phase } from '../EventBus'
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
import { FLOWER_SWATCH, ensureGardenFlowerTextures, flowerTextureKey } from '../art/gardenFlowers'
import { seasideMoodAt, toHex } from '../art/seasidePalette'
import { GardenLighting } from '../art/gardenLighting'
import { GardenAmbience } from '../art/gardenAmbience'

const PHASE_OVERRIDE = new URLSearchParams(window.location.search).get('phase')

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

interface BedVisual {
  wetOverlay: Phaser.GameObjects.Image
  flower: Phaser.GameObjects.Image
  notePin: Phaser.GameObjects.Graphics
  bloomTag: Phaser.GameObjects.Rectangle
  coDot: Phaser.GameObjects.Rectangle
  hitZone: Phaser.GameObjects.Zone
}

/** 《海风花圃》16-bit 独立全景箱庭子场景（2x3 高架木花床 + 60FPS 光影与自然动效）。 */
export class GardenScene extends Phaser.Scene {
  private identity: IslandIdentity = { character: 'bear', display: '小熊' }
  private gardenState: GardenState | null = null
  private selectedSlot: number | null = null
  private beds: BedVisual[] = []
  private selector!: Phaser.GameObjects.Graphics
  private vaseFlower!: Phaser.GameObjects.Image
  private basketRibbon!: Phaser.GameObjects.Graphics
  private actor!: Phaser.GameObjects.Image
  private actorShadow!: Phaser.GameObjects.Ellipse
  private actorTarget = { x: GARDEN_PROPS.playerIdle.x, y: GARDEN_PROPS.playerIdle.y, face: 'up' as Facing }
  private actorFacing: Facing = 'up'
  private walkClock = 0
  private tendBounce = 0
  private lighting!: GardenLighting
  private ambience!: GardenAmbience
  private lastBgBucket = -1
  private elapsed = 0
  private audioTimer = 0
  private disposed = false
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor() { super('Garden') }

  init(identity?: IslandIdentity): void {
    this.identity = identity ? { ...identity } : { character: 'bear', display: '小熊' }
    this.selectedSlot = null
    this.actorTarget = { ...GARDEN_PROPS.playerIdle, face: 'up' }
    this.actorFacing = 'up'
    this.walkClock = 0
    this.tendBounce = 0
    this.lastBgBucket = -1
    this.elapsed = 0
    this.audioTimer = 0
    this.disposed = false
  }

  create(): void {
    ensureGardenFlowerTextures(this)
    ensureGardenSoilTextures(this)
    const hour = gardenHourNow()
    paintGardenBackdrop(this, hour)
    this.cameras.main.setBackgroundColor(toHex(seasideMoodAt(hour).skyTop))
    this.lastBgBucket = Math.floor(hour * 6)

    this.add.image(-GARDEN_BLEED_X, -GARDEN_BLEED_TOP, GARDEN_BG_KEY).setOrigin(0).setDepth(0)

    this.beds = GARDEN_BEDS.map((bed) => {
      const wetOverlay = this.add
        .image(bed.x - 18, bed.y - 13, GARDEN_WET_SOIL_KEY)
        .setOrigin(0, 0)
        .setDepth(4)
        .setVisible(false)
      const flower = this.add
        .image(bed.x, bed.y + 7, flowerTextureKey('sunflower', 'seed'))
        .setOrigin(0.5, 1)
        .setDepth(12 + Math.floor(bed.y / 20))
        .setVisible(false)
      const notePin = this.add.graphics().setDepth(16 + Math.floor(bed.y / 20)).setVisible(false)
      notePin.fillStyle(0x4a2918).fillRect(bed.x + 10, bed.y + 1, 7, 6)
      notePin.fillStyle(0xefd19c).fillRect(bed.x + 11, bed.y + 2, 5, 3)
      notePin.fillStyle(0x7c4c2a).fillRect(bed.x + 13, bed.y + 6, 1, 4)

      const bloomTag = this.add.rectangle(bed.x - 13, bed.y - 10, 4, 4, 0xffe484).setDepth(26).setVisible(false)
      const coDot = this.add.rectangle(bed.x + 13, bed.y - 10, 3, 3, 0xffa6be).setDepth(26).setVisible(false)

      const hitZone = this.add
        .zone(bed.x, bed.y, 44, 36)
        .setDepth(30)
        .setInteractive({ useHandCursor: true })
      hitZone.on('pointerdown', () => this.selectSlot(bed.slot))
      return { wetOverlay, flower, notePin, bloomTag, coDot, hitZone }
    })

    this.selector = this.add.graphics().setDepth(28).setVisible(false)

    this.vaseFlower = this.add
      .image(GARDEN_PROPS.vase.x, GARDEN_PROPS.vase.y - 2, flowerTextureKey('sunflower', 'bloom'))
      .setOrigin(0.5, 1)
      .setScale(0.75)
      .setDepth(18)
      .setVisible(false)

    this.basketRibbon = this.add.graphics().setDepth(24).setVisible(false)
    const bx = GARDEN_PROPS.bouquetBasket.x
    const by = GARDEN_PROPS.bouquetBasket.y - 6
    this.basketRibbon.fillStyle(0xe85d75).fillRect(bx - 4, by - 2, 9, 4)
    this.basketRibbon.fillStyle(0xffd27d).fillRect(bx - 1, by - 2, 3, 4)

    // 左侧园艺台/花瓶 & 右侧邮花篮交互热区
    this.add
      .zone(44, 126, 54, 42)
      .setDepth(30)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => eventBus.emit('GARDEN_OPEN_MODAL', { modal: 'almanac' }))

    this.add
      .zone(278, 128, 48, 40)
      .setDepth(30)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => eventBus.emit('GARDEN_OPEN_MODAL', { modal: 'bouquets' }))

    this.actorShadow = this.add
      .ellipse(GARDEN_PROPS.playerIdle.x, GARDEN_PROPS.playerIdle.y - 1, 12, 4, 0x264428, 0.34)
      .setDepth(20)
    this.actor = this.add
      .image(GARDEN_PROPS.playerIdle.x, GARDEN_PROPS.playerIdle.y, CHARACTER_ATLAS, actorFrame(this.identity.character, 'up'))
      .setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
      .setDepth(22)

    this.lighting = new GardenLighting(this)
    this.ambience = new GardenAmbience(this)

    this.fitCamera()
    const onResize = () => this.fitCamera()
    this.scale.on('resize', onResize)

    const onIdentity = (id: IslandIdentity) => {
      this.identity = { ...id }
      this.actor.setFrame(actorFrame(this.identity.character, this.actorFacing))
    }
    const onStateUpdated = (state: GardenState) => {
      this.gardenState = state
      this.syncVisuals()
    }
    const onSelectSlot = ({ slot }: { slot: number | null }) => {
      this.selectedSlot = slot
      if (slot !== null && GARDEN_BEDS[slot]) {
        const bed = GARDEN_BEDS[slot]
        this.actorTarget = { x: bed.standX, y: bed.standY, face: bed.face }
      }
      this.redrawSelector()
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

    const cleanup = () => {
      if (this.disposed) return
      this.disposed = true
      this.scale.off('resize', onResize)
      eventBus.off('IDENTITY_CHANGED', onIdentity)
      eventBus.off('GARDEN_STATE_UPDATED', onStateUpdated)
      eventBus.off('GARDEN_SELECT_SLOT', onSelectSlot)
      eventBus.off('GARDEN_EFFECT', onEffect)
      this.lighting.destroy()
      this.ambience.destroy()
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)

    this.pushAudio(hour)
    eventBus.emit('SCENE_READY', { scene: 'garden', identity: this.identity })
    eventBus.emit('GARDEN_REQUEST_STATE', {})
  }

  private fitCamera(): void {
    const cam = this.cameras.main
    const vw = this.scale.width || 960
    const vh = this.scale.height || 640
    const compact = vw < 640
    // 手机缩放完整包入左右园艺台与邮花篮，且下方留足给操作卡；桌面适度微上移，底栏绝不压第 2 排花床
    const zoom = compact
      ? Math.max(1.12, Math.min(vw / 316, vh / 276))
      : Math.max(1.6, Math.min(vw / 356, vh / 264))
    cam.setZoom(zoom)
    cam.centerOn(GARDEN_W / 2, compact ? GARDEN_H / 2 + 12 : GARDEN_H / 2 + 8)
  }

  private selectSlot(slot: number): void {
    this.selectedSlot = slot
    const bed = GARDEN_BEDS[slot]
    if (bed) this.actorTarget = { x: bed.standX, y: bed.standY, face: bed.face }
    this.redrawSelector()
    eventBus.emit('GARDEN_PLOT_SELECTED', { slot })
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
      const key = flowerTextureKey(p.flower_id, p.stage, p.stage === 'bloom' && p.co_nurtured)
      if (this.textures.exists(key)) bv.flower.setTexture(key).setVisible(true)
      bv.notePin.setVisible(Boolean(p.note))
      bv.bloomTag.setVisible(p.stage === 'bloom')
      bv.coDot.setVisible(p.co_nurtured)
    }

    const vase = this.gardenState.vase
    if (vase.flower_id) {
      const vKey = flowerTextureKey(vase.flower_id, 'bloom', vase.co_nurtured)
      if (this.textures.exists(vKey)) this.vaseFlower.setTexture(vKey).setVisible(true)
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

    // 角色平滑移动到所选花床旁
    const dx = this.actorTarget.x - this.actor.x
    const dy = this.actorTarget.y - this.actor.y
    const dist = Math.hypot(dx, dy)
    if (dist > 1.2) {
      const step = Math.min(dist, 138 * dt)
      this.actor.x += (dx / dist) * step
      this.actor.y += (dy / dist) * step
      this.actorFacing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
      this.walkClock += dt
      this.actor.setFrame(actorFrame(this.identity.character, this.actorFacing, true, this.walkClock * 1000))
    } else {
      this.actorFacing = this.actorTarget.face
      this.actor.setFrame(actorFrame(this.identity.character, this.actorFacing))
    }
    if (this.tendBounce > 0) {
      this.tendBounce = Math.max(0, this.tendBounce - dt)
      const hop = this.reducedMotion.matches ? 0 : Math.sin((this.tendBounce / 0.45) * Math.PI) * 3
      this.actor.setY(this.actorTarget.y - hop)
    }
    this.actorShadow.setPosition(this.actor.x, this.actor.y - 1)
    this.actor.setDepth(Math.round(this.actor.y / 8) + 2)

    // 盛开花朵微风摇曳 & 提示点轻呼吸
    const reduced = this.reducedMotion.matches
    const plots = this.gardenState?.plots ?? []
    let hasBloom = false
    const glowSlots = GARDEN_BEDS.map((_, i) => {
      const p = plots[i]
      if (!p || p.stage !== 'bloom') return false
      hasBloom = true
      return p.co_nurtured || p.flower_id === 'lily' || p.flower_id === 'cotton'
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

    if (this.basketRibbon.visible && !reduced) {
      this.basketRibbon.setY(Math.sin(this.elapsed * 4.2) * 1.2)
    }

    this.lighting.update(hour, this.elapsed, glowSlots, reduced)
    this.ambience.update(hour, this.elapsed, dt, hasBloom, reduced)
  }
}
