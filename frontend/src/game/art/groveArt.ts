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
  seatedCount: number
  leaningCount: number
  leaning: boolean
  reducedMotion: boolean
  force?: boolean
}

export interface GroveEffectsController {
  update: (params: GroveEffectsUpdate) => void
  burstLeaves: (originX: number, originY: number) => void
  burstSitPuff: (originX: number, originY: number) => void
  destroy: () => void
}

export function createGroveArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(GROVE_BACKDROP)) {
    const tex = scene.textures.createCanvas(GROVE_BACKDROP, GROVE_MAX, GROVE_MAX)
    tex?.refresh()
  }
}

/** 绘制有机 16-bit 像素叶簇（碎叶边缘 + 非同心斑驳受光，彻底告别光滑圆环感）。 */
function paintOrganicCanopy(
  p: PixelArt,
  width: number,
  canopyBottom: number,
  colors: { out: string; deep: string; dark: string; mid: string; hi: string; sun: string },
  night: number,
): void {
  // 1. 构建全幅俯垂的有机古橡树冠轮廓（顶部浓密垂荫 + 两侧自然下垂枝叶）
  const edgeY: number[] = new Array(width)
  for (let x = 0; x < width; x++) {
    const nx = (x / Math.max(1, width)) * 2 - 1 // -1 .. 1
    const arch = Math.cos(nx * Math.PI * 0.48) * 10
    const wave =
      Math.sin(x * 0.055 + 0.4) * 9 +
      Math.sin(x * 0.13 + 1.8) * 5 +
      Math.cos(x * 0.27) * 3
    const sideDrop = nx * nx * 18
    const y = Math.round(canopyBottom - 10 - arch + sideDrop + wave)
    edgeY[x] = Math.max(18, Math.min(canopyBottom + 24, y))
  }

  // 2. 底层暗影与轮廓（锯齿像素叶缘，避免平直切线）
  for (let x = 0; x < width; x++) {
    const ey = edgeY[x]
    p.rect(x, 0, 1, ey, colors.deep)
    // 像素碎叶下缘轮廓
    const j = Math.floor(hash2(x >> 1, 13) * 3)
    p.rect(x, ey, 1, 2 + (j === 2 ? 1 : 0), colors.out)
    if (x % 3 === 0) p.rect(x, ey - 2, 2, 2, colors.deep)
  }

  // 3. 大块有机叶冠分团（非同心圆：通过错位小叶团叠加形成星露谷式层次树冠）
  const cols = Math.max(8, Math.round(width / 26))
  for (let i = 0; i <= cols; i++) {
    const bx = Math.round((i / cols) * width)
    const maxY = edgeY[Math.min(width - 1, Math.max(0, bx))] - 6
    const rows = Math.max(2, Math.floor(maxY / 16))
    for (let r = 0; r < rows; r++) {
      const h = hash2(i * 11 + r, 29)
      const cx = bx + Math.round((h - 0.5) * 16)
      const cy = Math.round(r * 16 + 6 + (hash2(i, r * 17 + 7) - 0.5) * 8)
      if (cy > maxY - 2) continue
      const rx = 13 + Math.floor(hash2(i, r + 41) * 9)
      const ry = 8 + Math.floor(hash2(i + 5, r + 53) * 5)
      // 暗面叶团
      p.ellipse(cx + 1, cy + 2, rx, ry, colors.dark)
      // 错位主叶团（微向左上受光）
      p.ellipse(cx - 2, cy - 1, Math.max(5, rx - 3), Math.max(4, ry - 2), colors.mid)
      // 锯齿状碎叶高光簇（绝不画同心小圆，改用 2x2/3x2 像素叶片簇）
      const depthRatio = cy / Math.max(1, canopyBottom)
      if (depthRatio < 0.84) {
        for (let k = 0; k < 5; k++) {
          const lx = cx - Math.round(rx * 0.55) + Math.floor(hash2(i * 7 + k, r * 13 + 3) * rx * 0.9)
          const ly = cy - Math.round(ry * 0.6) + Math.floor(hash2(i * 19 + k, r * 5 + 11) * ry * 0.85)
          p.rect(lx, ly, 3, 2, colors.hi)
          if (night < 0.65 && k < 2 && depthRatio < 0.62) {
            p.rect(lx, ly - 1, 2, 1, colors.sun)
          }
        }
      }
    }
  }

  // 4. 点缀深色叶隙（增加树冠内部立体感与手工像素呼吸感）
  for (let x = 4; x < width - 4; x += 5) {
    const ey = edgeY[x]
    for (let y = 6; y < ey - 4; y += 6) {
      const n = hash2(x, y + 91)
      if (n > 0.76) {
        p.rect(x, y, 2, 2, colors.deep)
        p.rect(x + 1, y + 1, 2, 1, colors.out)
      } else if (n < 0.14 && y < ey - 10) {
        p.rect(x, y, 2, 2, colors.hi)
      }
    }
  }
}

/** 16-bit 特写《古树荫下》：盘根百年古橡树、手工浓荫叶簇、步石草地、编织凉垫、木桩清茶与树根罐灯（纯自然基底）。 */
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

  // 1. 远景林间空隙与柔和像素天空
  const skyEnd = Math.min(height, rootY + 6)
  for (let y = 0; y < skyEnd; y++) {
    const t = Math.round((y / Math.max(1, skyEnd)) * 32) / 32
    p.rect(0, y, width, 1, toHex(skyColorAt(m, t)))
  }

  // 2. 远景柔和林缘丘陵与背景灌木剪影（营造被绿意环抱的小岛北坡感）
  const hillFar = tone('#659c6a', '#6d7a56', '#243a44')
  const hillMid = tone('#4f8753', '#596b48', '#1c3138')
  const bushDark = tone('#3a6d41', '#425638', '#15272e')
  for (let x = 0; x < width; x++) {
    const h1 = rootY - 16 + Math.round(Math.sin(x * 0.022 + 0.5) * 6 + Math.cos(x * 0.011) * 4)
    const h2 = rootY - 7 + Math.round(Math.sin(x * 0.038 + 2.1) * 4)
    p.rect(x, h1, 1, Math.max(1, rootY - h1 + 8), hillFar)
    p.rect(x, h2, 1, Math.max(1, rootY - h2 + 12), hillMid)
  }
  // 两侧林缘低矮灌木丛
  for (const [fx, r] of [[0.06, 18], [0.15, 14], [0.85, 14], [0.94, 18]] as const) {
    const bx = Math.round(width * fx)
    p.ellipse(bx, rootY - 4, r, Math.round(r * 0.6), bushDark)
    p.ellipse(bx - 2, rootY - 6, Math.round(r * 0.72), Math.round(r * 0.42), hillMid)
  }

  // 3. 树荫草地与温润像素草纹理
  const grassSun = tone('#92c36c', '#989f58', '#31504b')
  const grassLight = tone('#7eb362', '#849351', '#294542')
  const grassMid = tone('#659a50', '#6b7c46', '#213939')
  const grassShade = tone('#4a7c42', '#4f623b', '#182d31')
  const grassDeep = tone('#366035', '#3b4c30', '#122227')
  p.rect(0, rootY - 4, width, height - (rootY - 4), grassLight)

  for (let y = rootY; y < height; y += 2) {
    for (let x = y % 4; x < width; x += 6) {
      const n = hash2(x, y)
      if (n > 0.62) p.rect(x, y, 3, 1, grassMid)
      else if (n < 0.2) p.rect(x, y, 2, 1, grassSun)
    }
  }

  // 4. 古树宽阔三层树荫（层次柔和过渡）
  const shadeRx = Math.round(Math.min(width * 0.44, 154))
  p.ellipse(center, rootY + 18, shadeRx, 36, grassMid)
  p.ellipse(center, rootY + 14, Math.round(shadeRx * 0.8), 26, grassShade)
  p.ellipse(center, rootY + 8, Math.round(shadeRx * 0.54), 16, grassDeep)

  // 5. 南部回岛暖色步石小径
  const stoneMid = tone('#cfc0a2', '#c0a27f', '#515e6a')
  const stoneHi = tone('#e5d8bf', '#d6b994', '#6b7985')
  const stoneEdge = tone('#8c7c64', '#816a52', '#303c48')
  const stepCount = Math.max(3, Math.floor((height - (seatY + 26)) / 14))
  for (let i = 0; i < stepCount; i++) {
    const sy = seatY + 28 + i * 14
    if (sy > height - 8) break
    const sx = center + (i % 2 === 0 ? -4 : 5)
    p.ellipse(sx, sy + 1, 11, 4, stoneEdge)
    p.ellipse(sx, sy, 10, 3, stoneMid)
    p.rect(sx - 5, sy - 2, 7, 1, stoneHi)
  }

  // 6. 百年古橡树 gnarled 粗壮树干、主枝与盘根
  const barkOut = tone('#2b1710', '#291610', '#130e16')
  const barkDark = tone('#4a2a1b', '#472719', '#221b23')
  const barkMid = tone('#6b4029', '#6a3c24', '#33282f')
  const barkHi = tone('#8f5b3c', '#955d3a', '#483a40')
  const mossMid = tone('#518546', '#55703e', '#213a39')
  const mossHi = tone('#77aa5d', '#7b8a4b', '#32514c')

  // 粗壮微弯的苍劲树干（顶部与宽阔主枝自然衔接进浓荫）
  const trunkTop = Math.max(0, canopyBottom - 26)
  for (let y = trunkTop; y <= rootY + 5; y++) {
    const t = (y - trunkTop) / Math.max(1, rootY + 5 - trunkTop)
    const curve = Math.round(Math.sin(t * Math.PI) * -2)
    const topFlare = Math.round((1 - t) * (1 - t) * 7)
    const rootFlare = Math.round(t * t * t * 18)
    const hw = 19 + topFlare + rootFlare
    const cx = center + curve
    p.rect(cx - hw - 1, y, (hw + 1) * 2, 1, barkOut)
    p.rect(cx - hw, y, hw * 2, 1, barkDark)
    p.rect(cx - hw + 3, y, Math.max(4, hw * 2 - 8), 1, barkMid)
    p.rect(cx - hw + 4, y, Math.max(2, Math.round(hw * 0.36)), 1, barkHi)
    // 树冠下方在树干上投下深浅有致的树荫
    if (y < trunkTop + 14) p.rect(cx - hw, y, hw * 2, 1, barkDark)
    // 苍劲纵向像素树皮裂纹
    if ((y + 1) % 5 < 3) {
      p.rect(cx - Math.round(hw * 0.44), y, 1, 2, barkDark)
      p.rect(cx - 2, y, 2, 2, barkDark)
      p.rect(cx + Math.round(hw * 0.34), y, 2, 2, barkOut)
    }
  }
  // 树干左侧小树洞细节（温馨自然，无人工挂饰）
  p.ellipse(center - 6, rootY - 22, 4, 5, barkOut)
  p.ellipse(center - 6, rootY - 22, 2, 3, tone('#1d100b', '#1b0f0a', '#0c080f'))
  p.rect(center - 10, rootY - 24, 1, 4, barkHi)

  // 左右舒展主枝（托起头顶有机树冠）
  p.polygon([[center - 16, trunkTop + 16], [center - 74, trunkTop - 6], [center - 66, trunkTop + 7], [center - 14, trunkTop + 28]], barkDark)
  p.polygon([[center - 16, trunkTop + 17], [center - 68, trunkTop - 3], [center - 64, trunkTop + 3], [center - 15, trunkTop + 21]], barkMid)
  p.polygon([[center + 14, trunkTop + 18], [center + 78, trunkTop - 4], [center + 70, trunkTop + 9], [center + 14, trunkTop + 29]], barkDark)
  p.polygon([[center + 14, trunkTop + 19], [center + 72, trunkTop - 1], [center + 67, trunkTop + 4], [center + 14, trunkTop + 23]], barkMid)

  // 盘根错节的主根与青苔绒垫
  const roots: ReadonlyArray<readonly [number, number, number, number]> = [
    [-36, 4, 15, 5], [-48, 9, 10, 4], [-22, 7, 11, 4],
    [36, 4, 15, 5], [48, 9, 10, 4], [22, 7, 11, 4],
  ]
  for (const [dx, dy, rx, ry] of roots) {
    p.ellipse(center + dx, rootY + dy + 1, rx + 1, ry + 1, barkOut)
    p.ellipse(center + dx, rootY + dy, rx, ry, barkMid)
    p.ellipse(center + dx - 2, rootY + dy - 1, Math.max(3, rx - 4), Math.max(1, ry - 2), barkHi)
  }
  for (const [dx, dy, rx, ry] of [[-33, 3, 7, 3], [-16, 4, 5, 2], [29, 3, 7, 3], [42, 8, 5, 2]] as const) {
    p.ellipse(center + dx, rootY + dy, rx, ry, mossMid)
    p.rect(center + dx - 3, rootY + dy - 1, Math.max(3, rx - 2), 1, mossHi)
  }

  // 7. 树根前双人手工编织蒲草凉垫、靠树软抱枕与小茶盘
  const matOut = tone('#6b472a', '#644026', '#2b222a')
  const matBase = tone('#d6b984', '#c9a16d', '#5d5558')
  const matStripe = tone('#b8915c', '#ab7e4e', '#46424a')
  const cushion = tone('#f4e4c2', '#e4c79a', '#78737a')
  const pillowL = tone('#e8c796', '#d8ae7b', '#6d6269')
  const pillowR = tone('#d4ddb3', '#c2be8e', '#58696c')
  const pillowHi = tone('#fbf0d6', '#ebd4ae', '#8e8a92')
  // 靠在古树根前的两个松软像素抱枕（让坐下看起来是倚着树根纳凉，而非原地打坐）
  for (const [px, fill] of [[center - 14, pillowL], [center + 14, pillowR]] as const) {
    p.rect(px - 6, seatY - 12, 12, 7, matOut)
    p.rect(px - 5, seatY - 11, 10, 5, fill)
    p.rect(px - 4, seatY - 10, 8, 2, pillowHi)
  }
  p.rect(center - 28, seatY - 6, 56, 15, matOut)
  p.rect(center - 27, seatY - 5, 54, 13, matBase)
  for (let x = center - 24; x <= center + 24; x += 6) p.rect(x, seatY - 5, 2, 13, matStripe)
  // 凉垫左右小穗边
  for (let y = seatY - 4; y <= seatY + 6; y += 3) {
    p.rect(center - 30, y, 2, 1, matBase)
    p.rect(center + 28, y, 2, 1, matBase)
  }
  p.rect(center - 21, seatY - 4, 15, 9, matOut)
  p.rect(center - 20, seatY - 3, 13, 7, cushion)
  p.rect(center + 6, seatY - 4, 15, 9, matOut)
  p.rect(center + 7, seatY - 3, 13, 7, cushion)
  // 凉垫前缘精致双人原木小茶盘与两只小青瓷茶盏
  const trayWood = tone('#8c5a37', '#7f4d30', '#443235')
  const trayHi = tone('#b47c4f', '#a66b43', '#5c4648')
  const cupBody = tone('#e8f0df', '#dec8a8', '#839199')
  const cupTea = tone('#7ea964', '#8e9e56', '#4a6b5c')
  p.rect(center - 9, seatY + 4, 18, 6, matOut)
  p.rect(center - 8, seatY + 5, 16, 4, trayWood)
  p.rect(center - 7, seatY + 5, 14, 1, trayHi)
  p.rect(center - 6, seatY + 3, 4, 3, cupBody)
  p.rect(center - 5, seatY + 3, 2, 1, cupTea)
  p.rect(center + 2, seatY + 3, 4, 3, cupBody)
  p.rect(center + 3, seatY + 3, 2, 1, cupTea)

  // 8. 左侧小树桩茶座与温热青瓷茶杯
  p.ellipse(stumpX, stumpY + 4, 10, 4, grassDeep)
  p.rect(stumpX - 8, stumpY - 4, 16, 8, barkOut)
  p.rect(stumpX - 7, stumpY - 3, 14, 6, barkMid)
  p.ellipse(stumpX, stumpY - 4, 8, 3, tone('#d8bc8e', '#c6a273', '#61595e'))
  p.ellipse(stumpX, stumpY - 4, 5, 2, tone('#b79361', '#a57e50', '#484248'))
  p.rect(stumpX - 4, stumpY - 8, 4, 4, tone('#f5ebd2', '#e8d0ad', '#8f929b'))
  p.rect(stumpX - 3, stumpY - 7, 2, 1, tone('#7da663', '#8c9c55', '#4c6d5c'))
  p.rect(stumpX + 2, stumpY - 9, 4, 5, tone('#a85d46', '#9e523d', '#58383d'))
  p.rect(stumpX + 3, stumpY - 10, 2, 1, tone('#d4a66a', '#c89258', '#7a6354'))

  // 9. 右侧树根玻璃罐灯（白天透亮微光，黄昏/夜晚亮起暖金灯芯）
  p.ellipse(lanternX, lanternY + 4, 7, 3, grassDeep)
  p.rect(lanternX - 4, lanternY - 7, 8, 10, barkOut)
  const lit = night > 0.25 || dusk > 0.3
  p.rect(lanternX - 3, lanternY - 6, 6, 8, lit ? tone('#ffe28f', '#ffd573', '#ffdf85') : tone('#cbe2de', '#f2cf88', '#ffd97a'))
  p.rect(lanternX - 1, lanternY - 4, 2, 4, lit ? '#fff9dc' : '#eef8f6')
  p.rect(lanternX - 4, lanternY - 8, 8, 2, tone('#8c593b', '#835034', '#4d3a32'))
  p.rect(lanternX - 2, lanternY - 10, 4, 2, tone('#c79a65', '#be8a54', '#705843'))

  // 10. 手工像素化有机宽阔古橡树冠（碎叶边缘 + 自然叶团层次，无同心圆圈、无节日挂饰）
  paintOrganicCanopy(
    p,
    width,
    canopyBottom,
    {
      out: tone('#1b3b22', '#203322', '#0c191f'),
      deep: tone('#27522e', '#2c462b', '#12242a'),
      dark: tone('#386e3c', '#3f5d35', '#193238'),
      mid: tone('#528e4b', '#5d7440', '#244548'),
      hi: tone('#78b45c', '#8c924c', '#325956'),
      sun: tone('#a8cf6f', '#c8a156', '#446f66'),
    },
    night,
  )

  // 11. 草地自然野花、落叶与三叶草细节点缀
  const flowers = [tone('#fff7de', '#f7dfb8', '#8a99a8'), tone('#f4d26e', '#e5b35d', '#6e7e8f'), tone('#d9c4ef', '#c4a9cb', '#676f8a')]
  for (let i = 0; i < 20; i++) {
    const fx = 16 + Math.floor(hash2(i, 71) * Math.max(24, width - 32))
    const fy = rootY + 14 + Math.floor(hash2(i, 83) * Math.max(20, height - rootY - 26))
    if (Math.abs(fx - center) < 28 && Math.abs(fy - seatY) < 14) continue
    p.rect(fx, fy, 1, 1, flowers[i % flowers.length])
    p.rect(fx + 1, fy + 1, 1, 1, grassDeep)
  }
  const leafFall = tone('#b88948', '#b57b42', '#3e4742')
  for (const [dx, dy] of [[-48, 22], [-28, 30], [32, 26], [54, 18], [14, 34]] as const) {
    const lx = center + dx
    const ly = rootY + dy
    if (lx > 10 && lx < width - 10 && ly < height - 10) p.rect(lx, ly, 2, 1, leafFall)
  }

  p.texture(scene, GROVE_BACKDROP)
}

/** 绘制 16-bit 精致像素小红心（纯 1px 点阵构成，无抗锯齿矢量圆）。 */
function drawPixelHeart(g: Phaser.GameObjects.Graphics, fill: number, highlight: number, outline: number): void {
  g.clear()
  const rows = [
    '..oo.oo..',
    '.oHHoFFo.',
    'oHFFFFFFo',
    'oFFFFFFFo',
    '.oFFFFFo.',
    '..oFFFo..',
    '...oFo...',
    '....o....',
  ]
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c]
      if (ch === '.') continue
      g.fillStyle(ch === 'o' ? outline : ch === 'H' ? highlight : fill, 1)
      g.fillRect(c - 4, r - 4, 1, 1)
    }
  }
}

/** 60fps 活态光影层：树荫斑驳光斑、温茶热气、飘落橡树叶、夜间罐灯暖晕、萤火虫与并肩轻靠像素暖心。 */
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
  // 夜晚两人并肩静坐/轻靠时，有两只好奇的小萤火虫在身旁轻绕
  const companionFlies = Array.from({ length: 2 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 2, 2, i === 0 ? 0xfff7c8 : 0xffe38a, 0).setDepth(35),
    phase: i * Math.PI + 0.6,
  }))

  // 温热青瓷茶杯袅袅像素热气（左木桩 2 缕 + 凉垫茶盘 2 缕）
  const steams = Array.from({ length: 4 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 1, 2, 0xfdf8ec, 0).setDepth(31),
    matCup: i >= 2,
    slot: i % 2,
    offset: i * 740,
  }))

  const leaves = Array.from({ length: 7 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 3, 2, i % 3 === 0 ? 0x8cc262 : i % 3 === 1 ? 0xd5a558 : 0xa5cf68, 0).setDepth(30),
    originFrac: 0.14 + i * 0.12,
    life: i * 1250,
    maxLife: 7200 + (i % 3) * 1400,
  }))

  const burst: Array<{ rect: Phaser.GameObjects.Rectangle; vx: number; vy: number; age: number; max: number }> = []

  // 并肩轻靠时的 16-bit 像素小暖心与星光微粒
  const heartPrimary = scene.add.graphics().setDepth(37).setAlpha(0)
  drawPixelHeart(heartPrimary, 0xf28680, 0xffd7ce, 0x5c2623)
  const heartSecondary = scene.add.graphics().setDepth(36).setAlpha(0)
  drawPixelHeart(heartSecondary, 0xffd078, 0xfff6d2, 0x6b4322)
  const leanSparkles = Array.from({ length: 3 }, (_, i) => ({
    rect: scene.add.rectangle(0, 0, 2, 2, i === 1 ? 0xfff4c6 : 0xffd699, 0).setDepth(36),
    phase: i * 2.1,
  }))

  return {
    burstLeaves(originX: number, originY: number) {
      for (let i = 0; i < 6; i++) {
        const rect = scene.add
          .rectangle(originX + (i - 2.5) * 9, originY - 16 - (i % 3) * 6, 3, 2, i % 2 === 0 ? 0x8bc262 : 0xdfb162, 0.9)
          .setDepth(34)
        burst.push({ rect, vx: (i - 2.5) * 7, vy: 14 + (i % 3) * 4, age: 0, max: 1400 })
      }
    },
    burstSitPuff(originX: number, originY: number) {
      for (let i = 0; i < 4; i++) {
        const dir = i < 2 ? -1 : 1
        const rect = scene.add
          .rectangle(originX + dir * (4 + (i % 2) * 3), originY - 2, 2, 1, i % 2 === 0 ? 0xf5e5bc : 0xc7d98a, 0.85)
          .setDepth(33)
        burst.push({ rect, vx: dir * (7 + (i % 2) * 4), vy: -6 - (i % 2) * 3, age: 0, max: 520 })
      }
    },
    update({ width, height, hour, elapsed, seatedCount, leaningCount, leaning, reducedMotion }: GroveEffectsUpdate) {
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

      // 温茶热气：木桩茶杯常有轻雾；凉垫坐下后茶盘小杯也袅袅生烟
      for (const st of steams) {
        if (reducedMotion || (st.matCup && seatedCount <= 0)) {
          st.rect.setAlpha(0)
          continue
        }
        const cycle = ((elapsed + st.offset) % 2600) / 2600
        const bx = st.matCup
          ? layout.center + (st.slot === 0 ? -4 : 4)
          : layout.stumpX + (st.slot === 0 ? -2 : 4)
        const by = st.matCup ? layout.seatY + 2 : layout.stumpY - 9
        st.rect
          .setPosition(Math.round(bx + Math.sin(cycle * Math.PI * 2 + st.slot) * 1.6), Math.round(by - cycle * 9))
          .setAlpha(Math.sin(cycle * Math.PI) * (st.matCup ? 0.52 : 0.42))
      }

      for (const f of fireflies) {
        if (nightGlow < 0.2) { f.rect.setAlpha(0); continue }
        const t = reducedMotion ? f.phase : elapsed * f.speed + f.phase
        const x = width * f.fx + Math.sin(t) * 14
        const y = height * f.fy + Math.cos(t * 1.3) * 8
        const blink = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.2))
        f.rect.setPosition(Math.round(x), Math.round(y)).setAlpha(nightGlow * blink)
      }

      // 夜晚入座/轻靠时，近处小萤火虫温柔盘旋陪伴
      for (const cf of companionFlies) {
        if (reducedMotion || nightGlow < 0.22 || seatedCount <= 0) {
          cf.rect.setAlpha(0)
          continue
        }
        const t = elapsed * 0.0011 + cf.phase
        const rx = leaning ? 22 : 30
        const ry = leaning ? 10 : 14
        const blink = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.8))
        cf.rect
          .setPosition(
            Math.round(layout.center + Math.cos(t) * rx),
            Math.round(layout.seatY - 14 + Math.sin(t * 1.4) * ry),
          )
          .setAlpha(nightGlow * blink * 0.9)
      }

      for (const lf of leaves) {
        if (reducedMotion) { lf.rect.setAlpha(0); continue }
        const p = ((elapsed + lf.life) % lf.maxLife) / lf.maxLife
        if (p < 0.55) {
          const t = p / 0.55
          lf.rect
            .setPosition(
              Math.round(width * lf.originFrac + t * 24 + Math.sin(t * 7.5) * 6),
              Math.round(layout.canopyBottom - 8 + t * (height - layout.canopyBottom) * 0.7),
            )
            .setAlpha(Math.sin(t * Math.PI) * (seatedCount > 0 ? 0.88 : 0.76))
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
        const cycle = (elapsed % 3200) / 3200
        const arcAlpha = Math.sin(cycle * Math.PI)
        heartPrimary
          .setPosition(Math.round(layout.center + Math.sin(cycle * Math.PI * 2) * 3.5), Math.round(layout.seatY - 26 - cycle * 14))
          .setAlpha(arcAlpha * 0.92)
        if (leaningCount >= 2) {
          const cycle2 = ((elapsed + 1600) % 3200) / 3200
          heartSecondary
            .setPosition(Math.round(layout.center - 6 + Math.cos(cycle2 * Math.PI * 2) * 4), Math.round(layout.seatY - 24 - cycle2 * 13))
            .setAlpha(Math.sin(cycle2 * Math.PI) * 0.78)
        } else {
          heartSecondary.setAlpha(0)
        }
        for (const sp of leanSparkles) {
          const sc = ((elapsed * 0.0005 + sp.phase) % 1)
          sp.rect
            .setPosition(
              Math.round(layout.center + Math.cos(sp.phase + sc * 5) * 14),
              Math.round(layout.seatY - 18 - sc * 18),
            )
            .setAlpha(Math.sin(sc * Math.PI) * 0.78)
        }
      } else {
        heartPrimary.setAlpha(0)
        heartSecondary.setAlpha(0)
        leanSparkles.forEach((sp) => sp.rect.setAlpha(0))
      }
    },
    destroy() {
      lastPaintByScene.delete(scene)
      spots.forEach((s) => s.el.destroy())
      lanternOuter.destroy()
      lanternInner.destroy()
      fireflies.forEach((f) => f.rect.destroy())
      companionFlies.forEach((cf) => cf.rect.destroy())
      steams.forEach((st) => st.rect.destroy())
      leaves.forEach((lf) => lf.rect.destroy())
      burst.forEach((b) => b.rect.destroy())
      heartPrimary.destroy()
      heartSecondary.destroy()
      leanSparkles.forEach((sp) => sp.rect.destroy())
    },
  }
}
