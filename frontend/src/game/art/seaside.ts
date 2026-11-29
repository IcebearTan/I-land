import type Phaser from 'phaser'
import type { CharacterId } from '../../characters'
import { hash2 } from '../art'
import { makeTexture } from '../pixels'
import { PixelArt } from './island'
import { SeasideAmbience } from './seasideAmbience'
import { paintSeasideCamp } from './seasideCamp'
import { SeasideLighting } from './seasideLighting'
import { celestialAt, mixHex, seaColorAt, seasideMoodAt, skyColorAt, toHex } from './seasidePalette'

export const SEASIDE_MAX = 640
const BACKDROP = 'seaside-panorama-v1'
export type SeasideOccupant = { character: CharacterId; seat: 0 | 1; pose: 'arriving' | 'seated' | 'standing' | 'leaning' }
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

/** 天空与海岸为程序像素底图，人物统一从 Boot 预载 ART-02 图集。 */
export function createSeasideArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(BACKDROP)) makeTexture(scene, BACKDROP, Array(SEASIDE_MAX).fill('.'.repeat(SEASIDE_MAX)), {})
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
  const paintKey = `${width}x${height}:${Math.round(hour * 120)}:${occKey}:${lighthouseHex}`
  if (lastPaintByScene.get(scene) === paintKey && scene.textures.exists(BACKDROP)) return
  lastPaintByScene.set(scene, paintKey)

  const p = new PixelArt(width, height)
  const m = seasideMoodAt(hour)
  const layout = seasideLayout(width, height)
  const { horizon, shore, center } = layout

  // 1. 层次柔美的像素天空渐变（64 级平滑量化，无生硬断层）
  for (let y = 0; y < horizon; y++) {
    const t = Math.round((y / Math.max(1, horizon)) * 64) / 64
    p.rect(0, y, width, 1, toHex(skyColorAt(m, t)))
  }

  // 地平线处的柔光霞带（晨昏与晴朗皆有空间纵深感）
  const glowBand = Math.max(6, Math.round(horizon * 0.16))
  for (let dy = 0; dy < glowBand; dy++) {
    const k = 1 - dy / glowBand
    const y = horizon - 1 - dy
    const base = toHex(skyColorAt(m, y / Math.max(1, horizon)))
    const tint = m.night > 0.65 ? '#7c8db8' : m.warmth > 0.45 ? '#ffd48c' : '#fff7e8'
    p.rect(0, y, width, 1, mixHex(base, tint, k * k * (0.28 + m.dusk * 0.22)))
  }

  // 2. 静谧高空微星底色（闪烁与流星由 GPU 活态层 60fps 叠加）
  if (m.night > 0.35) {
    const fade = (m.night - 0.35) / 0.65
    for (let i = 0; i < Math.round(width / 7); i++) {
      const sx = Math.floor(hash2(i, 149) * width)
      const sy = 8 + Math.floor(hash2(i, 157) * Math.max(8, horizon - 26))
      const sky = toHex(skyColorAt(m, sy / Math.max(1, horizon)))
      const bright = 0.35 + hash2(i, 163) * 0.55
      const starCol = i % 9 === 0 ? '#ffe7c4' : i % 7 === 0 ? '#d8e8ff' : '#f8f2e6'
      p.rect(sx, sy, 1, 1, mixHex(sky, starCol, bright * fade))
      if (i % 13 === 0) {
        const arm = mixHex(sky, starCol, bright * fade * 0.55)
        p.rect(sx - 1, sy, 3, 1, arm)
        p.rect(sx, sy - 1, 1, 3, arm)
      }
    }
    // 两个人专属的心形星座（淡淡的玫瑰星辉，呼吸效果由 GPU 层加持）
    const hx = Math.round(width * 0.72)
    const hy = Math.round(horizon * 0.48)
    const baseSky = toHex(skyColorAt(m, hy / Math.max(1, horizon)))
    const heartStar = mixHex(baseSky, '#f6c9d4', 0.85 * fade)
    for (const [dx, dy] of [[-5, -2], [-2, -4], [1, -2], [4, -4], [7, -2], [5, 2], [1, 6], [-3, 2]]) {
      p.rect(hx + dx, hy + dy, 1, 1, heartStar)
    }
  }

  // 3. 太阳 / 月亮（本体像素，外层体积光晕由 GPU 光影层 60fps 渲染）
  const body = celestialAt(width, horizon, hour)
  if (body.visible) {
    const skyBehind = toHex(skyColorAt(m, Math.min(1, Math.max(0, body.y / Math.max(1, horizon)))))
    for (let r = body.radius + 9; r > body.radius; r -= 3) {
      p.ellipse(body.x, body.y, r, r, mixHex(skyBehind, body.lightHex, (body.radius + 10 - r) * 0.028))
    }
    p.ellipse(body.x, body.y, body.radius, body.radius, body.lightHex)
    p.ellipse(body.x - 1, body.y - 1, body.radius - 2, body.radius - 2, body.coreHex)
    if (!body.isSun) {
      p.rect(body.x + 2, body.y - 2, 2, 2, '#ded9cf')
      p.rect(body.x - 3, body.y + 2, 2, 1, '#ded9cf')
      p.rect(body.x + 1, body.y + 3, 1, 1, '#e4dfd6')
    }
  }

  // 4. 分层深远大海 + 微光水纹底色
  const waterHeight = Math.max(1, shore - horizon)
  for (let y = horizon; y < height; y++) {
    const t = Math.min(1, (y - horizon) / waterHeight)
    p.rect(0, y, width, 1, toHex(seaColorAt(m, t)))
  }
  p.rect(0, horizon, width, 1, mixHex(toHex(m.skyHorizon), toHex(m.seaFar), 0.45))
  p.rect(0, horizon + 1, width, 1, mixHex(toHex(m.seaFar), toHex(m.skyHorizon), 0.18))

  // 柔和远景水平海纹（近处宽缓、远处细密）
  const rippleCount = Math.round(width * 0.34)
  for (let i = 0; i < rippleCount; i++) {
    const depth = hash2(i, 175)
    const y = horizon + 3 + Math.floor(depth * Math.max(1, waterHeight - 6))
    const drift = Math.sin(motion / 3200 + i) * (0.8 + depth * 1.4)
    const x = Math.round(hash2(i, 187) * width + drift)
    const len = 2 + Math.floor(depth * 13 + hash2(i, 199) * 10)
    const base = toHex(seaColorAt(m, depth))
    const glint = m.dusk > 0.35 ? '#ffe3b3' : '#f5eee2'
    p.rect(x, y, len, 1, mixHex(base, glint, 0.08 + depth * 0.09))
  }

  // 日/月海面柔光倒影底色（闪烁碎金由 GPU 层实时微晃）
  if (body.visible) {
    for (let y = horizon + 2; y < shore - 2; y += 3) {
      const t = (y - horizon) / waterHeight
      const spread = 4 + t * 22
      const rx = body.x + (center - body.x) * t * 0.18 + Math.sin(y * 0.65 + motion / 1800) * spread * 0.14
      const len = spread * (0.65 + hash2(y, 213) * 0.72)
      const base = toHex(seaColorAt(m, t))
      const strength = (body.isSun ? 0.45 + m.warmth * 0.3 : 0.42) * (1 - t * 0.42)
      p.rect(Math.round(rx - len / 2), y, Math.round(len), 1 + Number(t > 0.72), mixHex(base, body.lightHex, strength))
    }
  }

  // 5. 两侧远山双岬角 + 遥远灯塔（实时联动灯语颜色）
  const farBack = mixHex(toHex(m.seaFar), toHex(m.skyHorizon), 0.48)
  const farFront = mixHex(toHex(m.seaFar), '#2a334d', 0.32)
  p.polygon([[0, horizon - 7], [width * 0.06, horizon - 14], [width * 0.14, horizon - 7], [width * 0.21, horizon + 1], [0, horizon + 1]], farBack)
  p.polygon([[0, horizon - 3], [width * 0.05, horizon - 9], [width * 0.11, horizon - 4], [width * 0.16, horizon + 2], [0, horizon + 2]], farFront)

  p.polygon([[width * 0.80, horizon + 1], [width * 0.88, horizon - 8], [width * 0.95, horizon - 5], [width, horizon - 9], [width, horizon + 1]], farBack)
  p.polygon([[width * 0.85, horizon + 2], [width * 0.92, horizon - 5], [width, horizon - 2], [width, horizon + 2]], farFront)

  const towerX = Math.round(width * 0.94)
  const towerBody = mixHex(farFront, '#f5eee2', 0.36)
  p.rect(towerX, horizon - 17, 4, 13, towerBody)
  p.rect(towerX, horizon - 12, 4, 2, mixHex(farFront, '#c95c5c', 0.45))
  p.rect(towerX - 1, horizon - 19, 6, 2, farFront)
  p.rect(towerX, horizon - 20, 4, 1, farFront)
  p.rect(towerX + 1, horizon - 17, 2, 2, m.night > 0.15 || m.dusk > 0.3 ? lighthouseHex : '#fff8e8')

  // 6. 湿润反光的沙滩海岸线（动态涌退泡沫由 GPU 活态层 60fps 呈现）
  const sand = toHex(m.sand)
  const wetSand = toHex(m.wetSand)
  const foam = toHex(m.foam)
  for (let x = 0; x < width; x++) {
    const curve = Math.round(4 * Math.sin((x / Math.max(1, width)) * Math.PI) + 2 * Math.sin(x / 52))
    const edge = shore + curve
    p.rect(x, edge, 1, height - edge, sand)
    // 湿润过渡沙带
    p.rect(x, edge, 1, 8, mixHex(sand, wetSand, 0.55))
    p.rect(x, edge, 1, 4, wetSand)
    // 柔和底层岸边薄浪线（保证 reduced-motion 或静态截图也很精致）
    p.rect(x, edge - 1, 1, 2, mixHex(foam, toHex(m.seaNear), 0.32))
    if (x % 15 < 6) p.rect(x, edge + 8, 1, 1, mixHex(sand, foam, 0.28))
  }

  // 7. 温馨双人木栈观海露台、串灯、马灯、野餐篮、足迹与前景沙丘
  paintSeasideCamp(p, width, height, layout, m, occupants)

  p.texture(scene, BACKDROP)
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

/** 封装 60 FPS GPU 光影与海洋氛围层，统一由 SeasideScene 生命周期管理。 */
export function createSeasideEffects(scene: Phaser.Scene): SeasideEffectsController {
  lastPaintByScene.delete(scene)
  const ambience = new SeasideAmbience(scene)
  const lighting = new SeasideLighting(scene)
  return {
    update(params) {
      const layout = seasideLayout(params.width, params.height)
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
      ambience.destroy()
      lighting.destroy()
    },
  }
}

export const SEASIDE_BACKDROP = BACKDROP
