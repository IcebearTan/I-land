import Phaser from 'phaser'
import type { OutfitId } from '../../characters'
import type { RoomAccount } from '../../seaside/types'
import { CHARACTER_ORIGIN, actorFrame, characterAtlasKey, type Facing } from '../../visual/artV2'
import type { MemberPosUpdate } from './SharedRoomClient'

export interface RemoteActorMember {
  account: RoomAccount
  sprite: RoomAccount
  outfit?: OutfitId
  x?: number | null
  y?: number | null
  facing?: Facing
  moving?: boolean
}

export interface RemoteActorLayerOptions {
  selfAccount: () => RoomAccount
  fallbackSpawn: () => { x: number; y: number; facing?: Facing }
  depthForY: (y: number) => number
  shadowDepth?: number
  shadowColor?: number
  shadowAlpha?: number
  reducedMotion?: () => boolean
}

interface RemoteActorState {
  account: RoomAccount
  sprite: RoomAccount
  outfit?: OutfitId
  image: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.Ellipse
  x: number
  y: number
  targetX: number
  targetY: number
  facing: Facing
  moving: boolean
  walkClock: number
  lastMoveAt: number
}

/**
 * 固定坐标系场景通用的远端伴侣精灵渲染层：
 * - 负责首帧精准落点、后续平滑插值、走路帧动画、穿搭即时更新与脚下阴影同步。
 */
export class RemoteActorLayer {
  private actors = new Map<RoomAccount, RemoteActorState>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: RemoteActorLayerOptions,
  ) {}

  syncMembers(members: readonly RemoteActorMember[]): void {
    const selfAcc = this.options.selfAccount()
    const visible = members.filter((m) => m.account !== selfAcc)
    for (const [acc, state] of this.actors) {
      if (!visible.some((m) => m.account === acc)) {
        state.image.destroy()
        state.shadow.destroy()
        this.actors.delete(acc)
      }
    }
    const now = performance.now()
    for (const member of visible) {
      const existing = this.actors.get(member.account)
      const fallback = this.options.fallbackSpawn()
      const hasCoord = typeof member.x === 'number' && Number.isFinite(member.x) && typeof member.y === 'number' && Number.isFinite(member.y)
      const tx = hasCoord ? member.x! : existing ? existing.targetX : fallback.x
      const ty = hasCoord ? member.y! : existing ? existing.targetY : fallback.y
      const facing: Facing = member.facing ?? existing?.facing ?? fallback.facing ?? 'down'
      const moving = Boolean(member.moving)
      if (!existing) {
        const atlas = characterAtlasKey(member.outfit)
        const shadow = this.scene.add
          .ellipse(tx, ty - 1, 12, 4, this.options.shadowColor ?? 0x3b2117, this.options.shadowAlpha ?? 0.24)
          .setDepth(this.options.shadowDepth ?? 1)
        const image = this.scene.add
          .image(tx, ty, atlas, actorFrame(member.sprite, facing, false, 0))
          .setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y)
          .setDepth(this.options.depthForY(ty))
        this.actors.set(member.account, {
          account: member.account,
          sprite: member.sprite,
          outfit: member.outfit,
          image,
          shadow,
          x: tx,
          y: ty,
          targetX: tx,
          targetY: ty,
          facing,
          moving,
          walkClock: 0,
          lastMoveAt: now,
        })
      } else {
        existing.outfit = member.outfit
        if (hasCoord) {
          if (Math.hypot(tx - existing.x, ty - existing.y) > 96) {
            existing.x = tx
            existing.y = ty
          }
          existing.targetX = tx
          existing.targetY = ty
        }
        existing.facing = facing
        existing.moving = moving
        if (moving) existing.lastMoveAt = now
        this.paintActor(existing, false)
      }
    }
  }

  applyPos(update: MemberPosUpdate): void {
    const state = this.actors.get(update.account)
    if (!state) return
    if (Math.hypot(update.x - state.x, update.y - state.y) > 96) {
      state.x = update.x
      state.y = update.y
    }
    state.targetX = update.x
    state.targetY = update.y
    state.facing = update.facing
    state.moving = update.moving
    state.lastMoveAt = performance.now()
  }

  update(delta: number): void {
    if (this.actors.size === 0) return
    const now = performance.now()
    const reduced = Boolean(this.options.reducedMotion?.())
    const lerpFactor = reduced ? 1 : 1 - Math.exp(-delta / 75)
    for (const state of this.actors.values()) {
      const dx = state.targetX - state.x
      const dy = state.targetY - state.y
      const dist = Math.hypot(dx, dy)
      if (dist > 0.35) {
        state.x += dx * lerpFactor
        state.y += dy * lerpFactor
      } else {
        state.x = state.targetX
        state.y = state.targetY
      }
      const walking = !reduced && (dist > 0.7 || (state.moving && now - state.lastMoveAt < 350))
      if (walking) state.walkClock += delta
      else state.walkClock = 0
      this.paintActor(state, walking)
    }
  }

  private paintActor(state: RemoteActorState, walking: boolean): void {
    const atlas = characterAtlasKey(state.outfit)
    const frame = actorFrame(state.sprite, state.facing, walking, state.walkClock)
    state.image.setTexture(atlas, frame).setPosition(state.x, state.y).setDepth(this.options.depthForY(state.y))
    state.shadow.setPosition(state.x, state.y - 1)
  }

  clear(): void {
    for (const state of this.actors.values()) {
      state.image.destroy()
      state.shadow.destroy()
    }
    this.actors.clear()
  }

  destroy(): void {
    this.clear()
  }
}
