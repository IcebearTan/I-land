import type Phaser from 'phaser'
import type { CharacterId } from '../../characters'
import { getActiveSeason } from '../../visual/season'
import { SeasideAmbience } from './seasideAmbience'
import { paintSeasideBackdrop, type SeasideBackdropOccupant } from './seasideBackdrop'
import { SeasideCampLayer } from './seasideCamp'
import { SeasideLighting } from './seasideLighting'

export const SEASIDE_MAX = 640
const BACKDROP = 'seaside-panorama-v1'
export type SeasideOccupant = SeasideBackdropOccupant
const lastPaintByScene = new WeakMap<Phaser.Scene, string>()

export function seasideLayout(width: number, height: number) {
  const portrait = height > width * 1.1
  const seatY = portrait ? Math.min(Math.round(height * .68), Math.max(110, height - 122)) : Math.round(height * .72)
  const horizon = Math.round(height * (portrait ? .30 : .38))
  const shore = Math.min(Math.round(height * (portrait ? .59 : .64)), seatY - 26)
  const center = Math.round(width * .5)
  return {
    horizon, shore, seatY, center, seats: [center - 12, center + 12] as [number, number], standingY: seatY + 14,
    leaningSeats: [center - 9, center + 9] as [number, number], singleLeaningSeats: [center - 6, center + 6] as [number, number], leaningY: seatY + 2,
  }
}

/** 座位由房间分配，与角色身份无关；依靠时身体稍稍靠近，头部形状由专用帧表达。 */
export function seasideActorPosition(width: number, height: number, seat: 0 | 1, pose: SeasideOccupant['pose'], companionPose?: SeasideOccupant['pose']) {
  const layout = seasideLayout(width, height)
  const positions = pose === 'leaning'
    ? companionPose && companionPose !== 'leaning' ? layout.singleLeaningSeats : layout.leaningSeats
    : layout.seats
  return {
    x: positions[seat],
    y: pose === 'seated' || pose === 'leaning' ? layout.seatY + 2 : layout.standingY,
  }
}

/** 天空与海岸为 4×4 Bayer 像素编织底图，营地与人物统一从 Boot 预载 ART-02/V2 16-bit PNG。 */
export function createSeasideArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(BACKDROP)) {
    const tex = scene.textures.createCanvas(BACKDROP, SEASIDE_MAX, SEASIDE_MAX)
    tex?.refresh()
  }
}

export function paintSeaside(
  scene: Phaser.Scene,
  width: number,
  height: number,
  hour: number,
  motion: number,
  participants: CharacterId | readonly SeasideOccupant[],
  lighthouseHex = '#ffd98a',
): void {
  const occupants: readonly SeasideOccupant[] = typeof participants === 'string'
    ? [{ character: participants, seat: participants === 'bear' ? 0 : 1, pose: 'seated' }]
    : participants
  const occKey = occupants.map((o) => `${o.character}:${o.seat}`).join(',')
  const paintKey = `${getActiveSeason()}:${width}x${height}:${Math.round(hour * 120)}:${occKey}:${lighthouseHex}`
  if (lastPaintByScene.get(scene) === paintKey && scene.textures.exists(BACKDROP)) return
  lastPaintByScene.set(scene, paintKey)

  const layout = seasideLayout(width, height)
  paintSeasideBackdrop(scene, BACKDROP, width, height, hour, motion, layout, occupants, lighthouseHex)
}

export interface SeasideEffectsController {
  update(params: {
    width: number
    height: number
    hour: number
    elapsed: number
    lighthouseHex: string
    leaning: boolean
    reducedMotion: boolean
    force?: boolean
  }): void
  destroy(): void
}

/** 封装 16-bit PNG 营地层 + 60 FPS GPU 潮涨潮落氛围层 + 双通道光影层，统一由 SeasideScene 生命周期管理。 */
export function createSeasideEffects(scene: Phaser.Scene): SeasideEffectsController {
  lastPaintByScene.delete(scene)
  const camp = new SeasideCampLayer(scene)
  const ambience = new SeasideAmbience(scene)
  const lighting = new SeasideLighting(scene)
  return {
    update(params) {
      const layout = seasideLayout(params.width, params.height)
      camp.update(params.width, params.height, layout, params.hour, params.lighthouseHex)
      ambience.update({
        width: params.width,
        height: params.height,
        layout,
        hour: params.hour,
        elapsed: params.elapsed,
        leaning: params.leaning,
        reducedMotion: params.reducedMotion,
      })
      lighting.update(
        {
          width: params.width,
          height: params.height,
          layout,
          hour: params.hour,
          elapsed: params.elapsed,
          lighthouseHex: params.lighthouseHex,
          leaning: params.leaning,
          reducedMotion: params.reducedMotion,
        },
        params.force,
      )
    },
    destroy() {
      lastPaintByScene.delete(scene)
      camp.destroy()
      ambience.destroy()
      lighting.destroy()
    },
  }
}

export const SEASIDE_BACKDROP = BACKDROP
