import type Phaser from 'phaser'
import { hash2 } from '../art'
import { PixelArt } from './island'
import { mixHex, seasideMoodAt, skyColorAt, toHex } from './seasidePalette'
import { groveLayout } from './groveNavigation'

export const GROVE_MAX = 640
export const GROVE_BACKDROP = 'grove-panorama-v1'
const lastPaintByScene = new WeakMap<Phaser.Scene, string>()

export interface GroveEffectsUpdate {
  width: number
  height: number
  hour: number
  elapsed: number
  leaning: boolean
  reducedMotion: boolean
  force?: boolean
}

export interface GroveEffectsController {
  update: (params: GroveEffectsUpdate) => void
  burstLeaves: (originX: number, originY: number) => void
  destroy: () => void
}

export function createGroveArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(GROVE_BACKDROP)) {
    const tex = scene.textures.createCanvas(GROVE_BACKDROP, GROVE_MAX, GROVE_MAX)
    tex?.refresh()
  }
}

/** 16-bit 特写《古树荫下》：盘根百年古橡树、阔叶浓荫、步石草地、编织凉垫、木桩清茶与树根罐灯（纯自然基底）。 */
export function paintGrove(scene: Phaser.Scene, width: number, height: number, hour: number): void {
  const paintKey = `${width}x${height}:${Math.round(hour * 60)}`
  if (lastPaintByScene.get(scene) === paintKey && scene.textures.exists(GROVE_BACKDROP)) return
  lastPaintByScene.set(scene, paintKey)

  const p = new PixelArt(width, height)
  const m = seasideMoodAt(hour)
  const layout = groveLayout(width, height)
  const { center, canopyBottom, rootY, seatY, stumpX, stumpY, lanternX, lanternY } = layout
  const night = m.night
  const dusk = m.dusk
  const tone = (dayHex: string, duskHex: string, nightHex: string) =>
    mixHex(mixHex(dayHex, duskHex, dusk * 0.85), nightHex, night)

  // 1. 远景林间空隙与柔和像素天空（树冠与草地之间的林际线）
  const skyEnd = Math.min(height, rootY + 6)
  for (let y = 0; y < skyEnd; y++) {
    const t = Math.round((y / Math.max(1, skyEnd)) * 32) / 32
    p.rect(0, y, width, 1, toHex(skyColorAt(m, t)))
  }

  // 2. 远景柔和丘陵与灌木剪影（营造北坡古树草坪的开阔纵深）
  const hillFar = tone('#5d9462', '#687654', '#243a44')
  const hillNear = tone('#4a7f4f', '#546648', '#1c3138')
  for (let x = 0; x < width; x++) {
    const h1 = rootY - 14 + Math.round(Math.sin(x * 0.024 + 0.5) * 6 + Math.cos(x * 0.011) * 4)
    const h2 = rootY - 6 + Math.round(Math.sin(x * 0.036 + 2.1) * 4)
    p.rect(x, h1, 1, Math.max(1, rootY - h1 + 8), hillFar)
    p.rect(x, h2, 1, Math.max(1, rootY - h2 + 12), hillNear)
  }

  // 3. 树荫草地与温润暖土基底（从 rootY - 4 铺至画布底部）
  const grassLight = tone('#7eb364', '#869652', '#2b4744')
  const grassMid = tone('#659c52', '#6c7e47', '#233b3b')
  const grassShade = tone('#4b7e43', '#4f633c', '#1a2f32')
  const grassDeep = tone('#386437', '#3c4e31', '#132429')
  p.rect(0, rootY - 4, width, height - (rootY - 4), grassLight)

  // 像素草坡微纹理（有秩序的星露谷风草簇与起伏色带）
  for (let y = rootY; y < height; y += 2) {
    for (let x = (y % 4); x < width; x += 6) {
      const n = hash2(x, y)
      if (n > 0.62) p.rect(x, y, 3, 1, grassMid)
      else if (n < 0.18) p.rect(x, y, 2, 1, tone('#95c473', '#9aa45d', '#33534e'))
    }
  }

  // 4. 古树宽阔三层树荫（自然椭圆阴影叠加）
  const shadeRx = Math.round(Math.min(width * 0.44, 152))
  p.ellipse(center, rootY + 18, shadeRx, 34, grassMid)
  p.ellipse(center, rootY + 14, Math.round(shadeRx * 0.8), 25, grassShade)
  p.ellipse(center, rootY + 8, Math.round(shadeRx * 0.54), 16, grassDeep)

  // 5. 南部回岛暖色步石小径（从草地底缘蜿蜒引至树荫凉垫前）
  const stoneMid = tone('#cfc0a2', '#c0a27f', '#515e6a')
  const stoneHi = tone('#e3d6bc', '#d4b792', '#6a7884')
  const stoneEdge = tone('#8f8068', '#836c54', '#313d49')
  const stepCount = Math.max(3, Math.floor((height - (seatY + 26)) / 14))
  for (let i = 0; i < stepCount; i++) {
    const sy = seatY + 28 + i * 14
    if (sy > height - 8) break
    const sx = center + (i % 2 === 0 ? -4 : 5)
    p.ellipse(sx, sy + 1, 11, 4, stoneEdge)
    p.ellipse(sx, sy, 10, 3, stoneMid)
    p.rect(sx - 5, sy - 2, 7, 1, stoneHi)
  }

  // 6. 百年古橡树特写树干与盘根错节的主根
  const barkOut = tone('#2c1810', '#2a1711', '#140f17')
  const barkDark = tone('#4a2b1c', '#48281a', '#231c24')
  const barkMid = tone('#6b412a', '#6a3c24', '#332930')
  const barkHi = tone('#8c593b', '#935b38', '#483a40')
  const mossMid = tone('#538748', '#56713f', '#213a39')
  const mossHi = tone('#78ab5e', '#7c8b4c', '#32514c')

  // 粗壮树干主体（向上没入茂密树冠）
  const trunkTop = Math.max(0, canopyBottom - 34)
  const trunkHalf = 22
  for (let y = trunkTop; y <= rootY + 4; y++) {
    const t = (y - trunkTop) / Math.max(1, rootY + 4 - trunkTop)
    const flare = Math.round(t * t * 14)
    const hw = trunkHalf + flare
    p.rect(center - hw - 1, y, (hw + 1) * 2, 1, barkOut)
    p.rect(center - hw, y, hw * 2, 1, barkDark)
    p.rect(center - hw + 3, y, Math.max(4, hw * 2 - 7), 1, barkMid)
    // 左侧受光面暖木纹高光
    p.rect(center - hw + 4, y, Math.max(2, Math.round(hw * 0.42)), 1, barkHi)
    if (y % 4 === 0) {
      p.rect(center - Math.round(hw * 0.25), y, 2, 3, barkDark)
      p.rect(center + Math.round(hw * 0.3), y + 1, 2, 2, barkOut)
    }
  }
  // 舒展左右粗枝（托起头顶浓荫）
  p.polygon([[center - 18, trunkTop + 14], [center - 74, trunkTop - 6], [center - 68, trunkTop + 6], [center - 16, trunkTop + 26]], barkDark)
  p.polygon([[center - 18, trunkTop + 15], [center - 68, trunkTop - 3], [center - 65, trunkTop + 2], [center - 17, trunkTop + 20]], barkMid)
  p.polygon([[center + 16, trunkTop + 16], [center + 76, trunkTop - 4], [center + 70, trunkTop + 8], [center + 16, trunkTop + 28]], barkDark)
  p.polygon([[center + 16, trunkTop + 17], [center + 70, trunkTop - 1], [center + 67, trunkTop + 4], [center + 16, trunkTop + 22]], barkMid)

  // 盘根主根（左右斜伸入草地，留出正前方柔和树根凹窝供两人靠坐）
  const roots: ReadonlyArray<readonly [number, number, number, number]> = [
    [-36, 4, 14, 5], [-46, 9, 10, 4], [-22, 7, 11, 4],
    [36, 4, 14, 5], [46, 9, 10, 4], [22, 7, 11, 4],
  ]
  for (const [dx, dy, rx, ry] of roots) {
    p.ellipse(center + dx, rootY + dy + 1, rx + 1, ry + 1, barkOut)
    p.ellipse(center + dx, rootY + dy, rx, ry, barkMid)
    p.ellipse(center + dx - 2, rootY + dy - 1, Math.max(3, rx - 4), Math.max(1, ry - 2), barkHi)
  }
  // 树根青苔绒垫
  for (const [dx, dy, rx, ry] of [[-32, 3, 7, 3], [-16, 4, 5, 2], [28, 3, 7, 3], [40, 8, 5, 2]] as const) {
    p.ellipse(center + dx, rootY + dy, rx, ry, mossMid)
    p.rect(center + dx - 3, rootY + dy - 1, Math.max(3, rx - 2), 1, mossHi)
  }

  // 7. 树根正前方双人手工编织蒲草凉垫（暖麻色 + 软坐垫）
  const matOut = tone('#6b472a', '#644026', '#2b222a')
  const matBase = tone('#d6b984', '#c9a16d', '#5d5558')
  const matStripe = tone('#b8915c', '#ab7e4e', '#46424a')
  const cushion = tone('#f2e2be', '#e2c598', '#78737a')
  p.rect(center - 26, seatY - 6, 52, 14, matOut)
  p.rect(center - 25, seatY - 5, 50, 12, matBase)
  for (let x = center - 22; x <= center + 22; x += 6) p.rect(x, seatY - 5, 2, 12, matStripe)
  // 左右两枚软抱枕坐垫
  p.rect(center - 20, seatY - 4, 14, 9, matOut)
  p.rect(center - 19, seatY - 3, 12, 7, cushion)
  p.rect(center + 6, seatY - 4, 14, 9, matOut)
  p.rect(center + 7, seatY - 3, 12, 7, cushion)

  // 8. 左侧小树桩茶座与温热像素茶杯
  p.ellipse(stumpX, stumpY + 4, 10, 4, grassDeep)
  p.rect(stumpX - 8, stumpY - 4, 16, 8, barkOut)
  p.rect(stumpX - 7, stumpY - 3, 14, 6, barkMid)
  p.ellipse(stumpX, stumpY - 4, 8, 3, tone('#d8bc8e', '#c6a273', '#61595e'))
  p.ellipse(stumpX, stumpY - 4, 5, 2, tone('#b79361', '#a57e50', '#484248'))
  // 陶土茶杯与一壶清茶
  p.rect(stumpX - 4, stumpY - 8, 4, 4, tone('#f5ebd2', '#e8d0ad', '#8f929b'))
  p.rect(stumpX - 3, stumpY - 7, 2, 1, tone('#7da663', '#8c9c55', '#4c6d5c'))
  p.rect(stumpX + 2, stumpY - 9, 4, 5, tone('#a85d46', '#9e523d', '#58383d'))
  p.rect(stumpX + 3, stumpY - 10, 2, 1, tone('#d4a66a', '#c89258', '#7a6354'))

  // 9. 右侧树根玻璃罐灯（白天透亮微光，黄昏/夜晚亮起暖金灯芯）
  p.ellipse(lanternX, lanternY + 4, 7, 3, grassDeep)
  p.rect(lanternX - 4, lanternY - 7, 8, 10, barkOut)
  const jarFill = night > 0.25 || dusk > 0.3
    ? tone('#ffe28f', '#ffd573', '#ffdf85')
    : tone('#cbe2de', '#f2cf88', '#ffd97a')
  p.rect(lanternX - 3, lanternY - 6, 6, 8, jarFill)
  p.rect(lanternX - 1, lanternY - 4, 2, 4, night > 0.25 || dusk > 0.3 ? '#fff9dc' : '#eef8f6')
  p.rect(lanternX - 4, lanternY - 8, 8, 2, tone('#8c593b', '#835034', '#4d3a32'))
  p.rect(lanternX - 2, lanternY - 10, 4, 2, tone('#c79a65', '#be8a54', '#705843'))

  // 10. 俯垂的宽阔 16-bit 百年古橡树树冠（环抱画面上方，无任何多余挂饰）
  const leafDeep = tone('#22492a', '#263e28', '#102127')
  const leafDark = tone('#326638', '#385532', '#172e34')
  const leafMid = tone('#4a8748', '#566f3d', '#213f42')
  const leafHi = tone('#73b058', '#898f4a', '#2f5452')
  const leafSun = tone('#a4cc6c', '#c69e52', '#426b62')

  const clusters: ReadonlyArray<readonly [number, number, number, number]> = [
    [0.06, 0.22, 46, 28], [0.20, 0.18, 56, 32], [0.36, 0.14, 62, 34],
    [0.50, 0.12, 68, 36], [0.64, 0.14, 62, 34], [0.80, 0.18, 56, 32], [0.94, 0.22, 46, 28],
    [0.12, 0.31, 36, 20], [0.28, 0.28, 42, 22], [0.46, 0.24, 48, 24],
    [0.62, 0.26, 44, 22], [0.78, 0.29, 38, 20], [0.91, 0.33, 32, 18],
  ]
  for (const [fx, fy, rx, ry] of clusters) {
    const cx = Math.round(width * fx)
    const cy = Math.round(Math.min(canopyBottom, height * fy))
    p.ellipse(cx, cy + 4, rx + 2, ry + 1, leafDeep)
    p.ellipse(cx, cy, rx, ry, leafDark)
    p.ellipse(cx - 2, cy - 3, Math.round(rx * 0.84), Math.round(ry * 0.78), leafMid)
    p.ellipse(cx - 5, cy - 6, Math.round(rx * 0.56), Math.round(ry * 0.5), leafHi)
    if (night < 0.7) p.ellipse(cx - 7, cy - 8, Math.round(rx * 0.26), Math.round(ry * 0.24), leafSun)
  }

  // 11. 草地上的自然野花、三叶草与几片落叶
  const flowers = [tone('#fff7de', '#f7dfb8', '#8a99a8'), tone('#f4d26e', '#e5b35d', '#6e7e8f'), tone('#d9c4ef', '#c4a9cb', '#676f8a')]
  for (let i = 0; i < 18; i++) {
    const fx = 16 + Math.floor(hash2(i, 71) * Math.max(24, width - 32))
    const fy = rootY + 14 + Math.floor(hash2(i, 83) * Math.max(20, height - rootY - 26))
    if (Math.abs(fx - center) < 28 && Math.abs(fy - seatY) < 14) continue
    p.rect(fx, fy, 1, 1, flowers[i % flowers.length])
    p.rect(fx + 1, fy + 1, 1, 1, grassDeep)
  }

  p.texture(scene, GROVE_BACKDROP)
}

/** 60fps 活态光影层：树荫斑驳光斑、飘落橡树叶、夜间罐灯暖晕、萤火虫与并肩轻靠暖心星尘。 */
export function createGroveEffects(scene: Phaser.Scene): GroveEffectsController {
  const spots: Array<{ el: Phaser.GameObjects.Ellipse; fx: number; fy: number; phase: number }> = []
  const spotDefs: ReadonlyArray<readonly [number, number, number]> = [
    [-0.24, 0.08, 12], [-0.14, 0.16, 10], [-0.04, 0.22, 11],
    [0.10, 0.18, 12], [0.22, 0.11, 10], [0.28, 0.24, 9], [-0.28, 0.25, 9],
  ]
  for (let i = 0; i < spotDefs.length; i++) {
    const [fx, fy, w] = spotDefs[i]
    const el = scene.add.ellipse(0, 0, w, Math.round(w * 0.44), 0xf7eb9e, 0).setDepth(2)
    spots.push({ el, fx, fy, phase: i * 1.1 })
  }

  const lanternOuter = scene.add.ellipse(0, 0, 56, 40, 0xffc86b, 0).setDepth(24)
  const lanternInner = scene.add.ellipse(0, 0, 24, 18, 0xffe89e, 0).setDepth(25)

  const fireflies = Array.from({ length: 12 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 2, 2, i % 3 === 0 ? 0xfff5be : 0xffe07d, 0).setDepth(32),
    fx: 0.1 + hash2(i, 19) * 0.8,
    fy: 0.26 + hash2(i, 37) * 0.56,
    phase: i * 1.37,
    speed: 0.001 + (i % 4) * 0.0003,
  }))

  const leaves = Array.from({ length: 6 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 3, 2, i % 2 === 0 ? 0x8cc262 : 0xd5a558, 0).setDepth(30),
    originFrac: 0.18 + i * 0.13,
    life: i * 1400,
    maxLife: 7600 + (i % 3) * 1400,
  }))

  const burst: Array<{ rect: Phaser.GameObjects.Rectangle; vx: number; vy: number; age: number; max: number }> = []
  const leanSpark = scene.add.rectangle(0, 0, 3, 3, 0xffdf9e, 0).setDepth(36)

  return {
    burstLeaves(originX: number, originY: number) {
      for (let i = 0; i < 6; i++) {
        const rect = scene.add
          .rectangle(originX + (i - 2.5) * 9, originY - 16 - (i % 3) * 6, 3, 2, i % 2 === 0 ? 0x8bc262 : 0xdfb162, 0.9)
          .setDepth(34)
        burst.push({ rect, vx: (i - 2.5) * 7, vy: 14 + (i % 3) * 4, age: 0, max: 1400 })
      }
    },
    update({ width, height, hour, elapsed, leaning, reducedMotion }: GroveEffectsUpdate) {
      const m = seasideMoodAt(hour)
      const layout = groveLayout(width, height)
      const dayLight = Math.max(0, 1 - m.night * 1.15)
      const nightGlow = Math.max(m.night, m.dusk * 0.65)

      for (const s of spots) {
        const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.0012 + s.phase) * 2.5
        s.el.setPosition(
          Math.round(layout.center + width * s.fx + sway),
          Math.round(layout.rootY + height * s.fy),
        )
        s.el.setFillStyle(m.dusk > 0.3 ? 0xffd088 : 0xf7eb9e, dayLight * (0.14 + 0.06 * Math.sin(elapsed * 0.001 + s.phase)))
      }

      const pulse = reducedMotion ? 0 : Math.sin(elapsed * 0.0032) * 0.04
      lanternOuter.setPosition(layout.lanternX, layout.lanternY - 2).setAlpha(nightGlow * (0.24 + pulse))
      lanternInner.setPosition(layout.lanternX, layout.lanternY - 3).setAlpha(nightGlow * (0.36 + pulse))

      for (const f of fireflies) {
        if (nightGlow < 0.2) { f.rect.setAlpha(0); continue }
        const t = reducedMotion ? f.phase : elapsed * f.speed + f.phase
        const x = width * f.fx + Math.sin(t) * 14
        const y = height * f.fy + Math.cos(t * 1.3) * 8
        const blink = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.2))
        f.rect.setPosition(Math.round(x), Math.round(y)).setAlpha(nightGlow * blink)
      }

      for (const lf of leaves) {
        if (reducedMotion) { lf.rect.setAlpha(0); continue }
        const p = ((elapsed + lf.life) % lf.maxLife) / lf.maxLife
        if (p < 0.5) {
          const t = p / 0.5
          lf.rect
            .setPosition(
              Math.round(width * lf.originFrac + t * 22 + Math.sin(t * 7) * 5),
              Math.round(layout.canopyBottom - 8 + t * (height - layout.canopyBottom) * 0.68),
            )
            .setAlpha(Math.sin(t * Math.PI) * 0.82)
        } else lf.rect.setAlpha(0)
      }

      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i]
        b.age += 16
        if (b.age >= b.max) { b.rect.destroy(); burst.splice(i, 1); continue }
        const t = b.age / b.max
        b.rect.setPosition(b.rect.x + b.vx * 0.016 + Math.sin(t * 9) * 0.35, b.rect.y + b.vy * 0.016).setAlpha(1 - t)
      }

      if (leaning && !reducedMotion) {
        const cycle = (elapsed % 2800) / 2800
        leanSpark
          .setPosition(Math.round(layout.center + Math.sin(cycle * 6) * 3), Math.round(layout.seatY - 22 - cycle * 12))
          .setAlpha(Math.sin(cycle * Math.PI) * 0.85)
      } else {
        leanSpark.setAlpha(0)
      }
    },
    destroy() {
      lastPaintByScene.delete(scene)
      spots.forEach((s) => s.el.destroy())
      lanternOuter.destroy()
      lanternInner.destroy()
      fireflies.forEach((f) => f.rect.destroy())
      leaves.forEach((lf) => lf.rect.destroy())
      burst.forEach((b) => b.rect.destroy())
      leanSpark.destroy()
    },
  }
}
