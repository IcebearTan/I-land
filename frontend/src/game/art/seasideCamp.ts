import type { CharacterId } from '../../characters'
import { hash2 } from '../art'
import { PixelArt } from './island'
import { mixHex, toHex, type SeasideMood } from './seasidePalette'

export interface SeasideCampLayout {
  horizon: number
  shore: number
  seatY: number
  center: number
  seats: readonly [number, number]
}

export interface CampOccupant {
  character: CharacterId
  seat: 0 | 1
  pose: 'arriving' | 'seated' | 'standing' | 'leaning'
}

export interface CampLightAnchors {
  lanternX: number
  lanternY: number
  leftPostX: number
  rightPostX: number
  postTopY: number
  bulbs: ReadonlyArray<readonly [number, number]>
  cups: ReadonlyArray<readonly [number, number]>
}

/** 计算露台马灯、双木桩暖光串灯与成对热茶杯的统一坐标，供底图与 GPU 光影共用。 */
export function seasideCampAnchors(layout: SeasideCampLayout): CampLightAnchors {
  const { center, seatY } = layout
  const leftPostX = center - 58
  const rightPostX = center + 58
  const postTopY = seatY - 31
  const bulbs: Array<readonly [number, number]> = []
  const count = 7
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const bx = Math.round(leftPostX + (rightPostX - leftPostX) * t)
    // 优雅悬在两人头顶上方的自然垂坠弧线，完全不遮挡人物脑袋
    const sag = Math.round(Math.sin(t * Math.PI) * 5)
    const by = postTopY + 1 + sag
    bulbs.push([bx, by])
  }
  return {
    lanternX: center - 47,
    lanternY: seatY + 2,
    leftPostX,
    rightPostX,
    postTopY,
    bulbs,
    cups: [
      [center + 33, seatY - 3],
      [center + 40, seatY - 1],
    ],
  }
}

function drawDeckAndBlanket(p: PixelArt, layout: SeasideCampLayout, m: SeasideMood): void {
  const { center, seatY, seats } = layout
  const sand = toHex(m.sand)
  const shade = toHex(m.shade)
  const nightMix = m.night * 0.34
  const woodDark = mixHex('#5d3720', shade, nightMix * 0.6)
  const woodEdge = mixHex('#7c4c2c', shade, nightMix * 0.7)
  const woodBase = mixHex('#b98653', shade, nightMix * 0.75)
  const woodHi = mixHex('#dfba85', shade, nightMix * 0.65)
  const nail = mixHex('#4a2d1b', shade, nightMix * 0.4)

  // 露台底部的柔和沙影
  p.ellipse(center, seatY + 11, 60, 9, mixHex(sand, shade, 0.44))
  p.ellipse(center, seatY + 10, 56, 7, mixHex(sand, shade, 0.56))

  // 雕花橡木观海露台（带透视梯形厚度与木板拼缝）
  p.polygon(
    [
      [center - 54, seatY - 6],
      [center + 54, seatY - 6],
      [center + 58, seatY + 9],
      [center - 58, seatY + 9],
    ],
    woodDark,
  )
  p.rect(center - 57, seatY + 9, 114, 3, woodDark)
  p.rect(center - 56, seatY + 8, 112, 2, woodEdge)

  // 5 块横向木板 + 木纹高光 + 两端铜钉
  for (let row = 0; row < 5; row++) {
    const ry = seatY - 5 + row * 3
    const halfW = 53 + Math.floor(row * 0.8)
    const plank = row % 2 === 0 ? woodBase : mixHex(woodBase, woodEdge, 0.22)
    p.rect(center - halfW, ry, halfW * 2, 2, plank)
    p.rect(center - halfW + 1, ry, halfW * 2 - 2, 1, mixHex(plank, woodHi, 0.24))
    // 木板接头纹理
    const seamX = center - 28 + ((row * 23) % 56)
    p.rect(seamX, ry, 1, 2, woodEdge)
    p.rect(center - halfW + 4, ry + 1, 1, 1, nail)
    p.rect(center + halfW - 5, ry + 1, 1, 1, nail)
  }

  // 暖色格纹编织野餐毯（铺在露台中央偏下，带边缘流苏）
  const rugL = center - 34
  const rugR = center + 30
  const rugTop = seatY - 5
  const rugH = 12
  const rugCream = mixHex('#f7ead2', shade, nightMix * 0.55)
  const rugCoral = mixHex('#d97d6c', shade, nightMix * 0.55)
  const rugGold = mixHex('#e8bd7a', shade, nightMix * 0.55)
  const rugShadow = mixHex('#8a5743', shade, nightMix * 0.45)

  p.rect(rugL - 1, rugTop + 1, rugR - rugL + 2, rugH, rugShadow)
  p.rect(rugL, rugTop, rugR - rugL, rugH - 1, rugCream)
  // 横竖格纹织线
  for (let y = rugTop + 2; y < rugTop + rugH - 1; y += 3) {
    p.rect(rugL, y, rugR - rugL, 1, rugCoral)
  }
  for (let x = rugL + 4; x < rugR - 2; x += 8) {
    p.rect(x, rugTop, 2, rugH - 1, mixHex(rugGold, rugCream, 0.3))
  }
  p.rect(rugL, rugTop, rugR - rugL, 1, mixHex('#fff8e8', shade, nightMix * 0.45))
  // 毯子两侧流苏
  for (let y = rugTop + 1; y < rugTop + rugH - 1; y += 2) {
    p.rect(rugL - 2, y, 2, 1, rugCream)
    p.rect(rugR, y, 2, 1, rugCream)
  }

  // 两枚厚实松软的双色坐垫（左奶白、右海雾青）
  for (const [i, sx] of seats.entries()) {
    const main = i === 0 ? mixHex('#f8efe0', shade, nightMix * 0.5) : mixHex('#7fb6b0', shade, nightMix * 0.5)
    const rim = i === 0 ? mixHex('#d1b894', shade, nightMix * 0.45) : mixHex('#507e7c', shade, nightMix * 0.45)
    const hi = i === 0 ? mixHex('#fffcf4', shade, nightMix * 0.4) : mixHex('#b5dcd5', shade, nightMix * 0.45)
    p.ellipse(sx, seatY + 2, 11, 4, mixHex(woodDark, rugShadow, 0.5))
    p.rect(sx - 10, seatY - 4, 20, 6, rim)
    p.rect(sx - 9, seatY - 5, 18, 6, main)
    p.rect(sx - 7, seatY - 5, 14, 1, hi)
    p.rect(sx - 8, seatY, 16, 1, rim)
  }
}

function drawStringLightPosts(p: PixelArt, anchors: CampLightAnchors, m: SeasideMood): void {
  const shade = toHex(m.shade)
  const nightMix = m.night * 0.35
  const postDark = mixHex('#563521', shade, nightMix * 0.5)
  const postMid = mixHex('#855636', shade, nightMix * 0.65)
  const postHi = mixHex('#b8895c', shade, nightMix * 0.55)
  const rope = mixHex('#d7ba8c', shade, nightMix * 0.5)
  const cord = mixHex('#4a3832', shade, nightMix * 0.3)

  // 左右两根风化漂流木柱
  for (const px of [anchors.leftPostX, anchors.rightPostX]) {
    p.ellipse(px, anchors.lanternY + 6, 5, 2, mixHex(toHex(m.sand), shade, 0.48))
    p.rect(px - 2, anchors.postTopY, 4, anchors.lanternY + 6 - anchors.postTopY, postDark)
    p.rect(px - 1, anchors.postTopY, 2, anchors.lanternY + 5 - anchors.postTopY, postMid)
    p.rect(px - 1, anchors.postTopY + 1, 1, anchors.lanternY + 3 - anchors.postTopY, postHi)
    // 柱顶麻绳结
    p.rect(px - 2, anchors.postTopY + 2, 4, 2, rope)
    p.rect(px - 1, anchors.postTopY - 1, 2, 1, postHi)
  }

  // 悬垂暖灯串细绳（连接两木桩）
  const span = anchors.rightPostX - anchors.leftPostX
  for (let dx = 2; dx < span - 1; dx++) {
    const t = dx / span
    const y = anchors.postTopY + 1 + Math.round(Math.sin(t * Math.PI) * 5)
    p.rect(anchors.leftPostX + dx, y, 1, 1, cord)
  }

  // 7 颗小串灯（夜晚/黄昏亮起奶油金灯芯）
  const lit = m.night > 0.12 || m.dusk > 0.35
  const bulbCore = lit ? '#fff5cf' : mixHex('#e9dec6', shade, 0.35)
  const bulbRim = lit ? '#ffcb74' : mixHex('#b8a58c', shade, 0.45)
  for (const [bx, by] of anchors.bulbs) {
    p.rect(bx, by, 1, 1, cord)
    p.rect(bx - 1, by + 1, 3, 2, bulbRim)
    p.rect(bx, by + 1, 1, 2, bulbCore)
  }
}

function drawCozyProps(p: PixelArt, layout: SeasideCampLayout, anchors: CampLightAnchors, m: SeasideMood): void {
  const { center, seatY } = layout
  const shade = toHex(m.shade)
  const nightMix = m.night * 0.35
  const lit = m.night > 0.08 || m.dusk > 0.25

  // 1. 左侧黄铜手提露营马灯（放在露台左角）
  const lx = anchors.lanternX
  const ly = anchors.lanternY
  p.ellipse(lx, ly + 2, 5, 2, mixHex(toHex(m.sand), shade, 0.45))
  // 底座与灯框
  p.rect(lx - 4, ly, 9, 2, '#5b3922')
  p.rect(lx - 3, ly - 1, 7, 1, '#8c5b37')
  p.rect(lx - 3, ly - 9, 7, 8, '#664026')
  // 灯罩玻璃 & 暖火苗
  p.rect(lx - 2, ly - 8, 5, 7, lit ? '#ffcf76' : '#d8d2be')
  p.rect(lx - 1, ly - 7, 3, 5, lit ? '#fff4cc' : '#ede6d2')
  if (lit) p.rect(lx, ly - 6, 1, 2, '#ffffff')
  p.rect(lx, ly - 8, 1, 7, '#7d5030')
  // 灯顶与小提手
  p.rect(lx - 4, ly - 10, 9, 1, '#5b3922')
  p.rect(lx - 3, ly - 12, 7, 2, '#8c5b37')
  p.rect(lx - 2, ly - 14, 5, 1, '#b8895c')
  p.rect(lx - 2, ly - 13, 1, 1, '#b8895c')
  p.rect(lx + 2, ly - 13, 1, 1, '#b8895c')

  // 2. 右侧成对热茶陶瓷杯（杯中热可可色，蒸汽由 GPU 60fps 飘起）
  const [cupA, cupB] = anchors.cups
  const cupColors = [
    [mixHex('#fbf3e4', shade, nightMix * 0.45), mixHex('#d9c29e', shade, nightMix * 0.45)],
    [mixHex('#f2d6d0', shade, nightMix * 0.45), mixHex('#c49894', shade, nightMix * 0.45)],
  ] as const
  ;[cupA, cupB].forEach(([cx, cy], idx) => {
    const [body, rim] = cupColors[idx]
    p.rect(cx, cy + 4, 6, 1, mixHex('#684126', shade, 0.35))
    p.rect(cx, cy, 5, 4, body)
    p.rect(cx + 5, cy + 1, 1, 2, rim)
    p.rect(cx + 1, cy, 3, 1, '#7a4b2d') // 热茶液面
    p.rect(cx, cy + 3, 5, 1, rim)
  })

  // 3. 露台右外侧的藤编野餐篮 + 小花束
  const bx = center + 49
  const by = seatY + 2
  const basketDark = mixHex('#7c502d', shade, nightMix * 0.5)
  const basketMid = mixHex('#be8b54', shade, nightMix * 0.55)
  const basketHi = mixHex('#e0b77d', shade, nightMix * 0.5)
  p.ellipse(bx, by + 4, 8, 3, mixHex(toHex(m.sand), shade, 0.45))
  p.rect(bx - 6, by - 4, 13, 8, basketDark)
  p.rect(bx - 5, by - 3, 11, 6, basketMid)
  for (let row = 0; row < 3; row++) {
    p.rect(bx - 5, by - 2 + row * 2, 11, 1, row % 2 === 0 ? basketHi : basketDark)
  }
  // 篮盖与提手弧线
  p.rect(bx - 6, by - 5, 13, 2, basketHi)
  p.rect(bx - 4, by - 7, 1, 2, basketDark)
  p.rect(bx + 4, by - 7, 1, 2, basketDark)
  p.rect(bx - 3, by - 8, 7, 1, basketDark)
  // 篮边露出一点暖粉/奶白格纹餐巾角
  p.rect(bx - 3, by - 4, 4, 2, mixHex('#f7e8d0', shade, nightMix * 0.45))
  p.rect(bx - 2, by - 3, 2, 1, mixHex('#e38579', shade, nightMix * 0.45))
}

function drawBeachDetails(
  p: PixelArt,
  width: number,
  height: number,
  layout: SeasideCampLayout,
  m: SeasideMood,
  occupants: readonly CampOccupant[],
): void {
  const { center, seatY, shore, seats } = layout
  const sand = toHex(m.sand)
  const shade = toHex(m.shade)
  const foliage = toHex(m.foliage)
  const foliageHi = mixHex(foliage, '#9bc96b', 0.36 * (1 - m.night * 0.65))
  const foliageDark = mixHex(foliage, '#1e3530', 0.45)

  // 细腻的沙丘纹路与贝壳点缀（避开露台正下方）
  for (let i = 0; i < Math.round(width / 3.2); i++) {
    const x = Math.round(hash2(i, 271) * width)
    const y = shore + 14 + Math.round(hash2(i, 281) * Math.max(8, height - shore - 16))
    if (Math.abs(x - center) < 70 && Math.abs(y - seatY) < 28) continue
    p.rect(x, y, 2, 1, mixHex(sand, shade, 0.32))
    if (i % 6 === 0) p.rect(x + 2, y - 1, 2, 1, mixHex(sand, '#fff5e0', 0.28 * (1 - m.night * 0.55)))
  }

  // 每位真实岛民各自走向座位的脚印（离开即消失）
  for (const { character, seat } of occupants) {
    const outward = seat === 0 ? -1 : 1
    for (let i = 0; i < 4; i++) {
      const fx = seats[seat] + outward * (8 + i * 4)
      const fy = seatY + 20 + i * 9
      const fw = character === 'bear' ? 3 : 2
      p.rect(fx, fy, fw, 2, mixHex(sand, shade, 0.4))
      p.rect(fx + outward * 5, fy + 4, 2, 2, mixHex(sand, shade, 0.38))
    }
  }

  // 沙滩上的暖灰卵石、一枚粉贝壳与一枚小海星
  const rx = center + 76
  const ry = seatY + 24
  p.ellipse(rx, ry + 1, 6, 3, mixHex(sand, shade, 0.45))
  p.ellipse(rx, ry, 5, 3, mixHex('#a59e91', shade, 0.38))
  p.rect(rx - 3, ry - 2, 5, 1, mixHex('#efe7d8', shade, 0.45))

  for (const [sx, sy] of [
    [center - 44, seatY + 28],
    [center + 22, seatY + 42],
  ]) {
    p.rect(sx, sy, 4, 2, mixHex('#e9b5a2', shade, m.night * 0.35))
    p.rect(sx + 1, sy - 1, 2, 1, mixHex('#fff5e6', shade, m.night * 0.35))
  }
  // 小海星
  const stX = center - 74
  const stY = seatY + 18
  const starCol = mixHex('#e38d6f', shade, m.night * 0.42)
  p.rect(stX, stY - 2, 1, 5, starCol)
  p.rect(stX - 2, stY, 5, 1, starCol)
  p.rect(stX - 1, stY + 1, 1, 1, starCol)
  p.rect(stX + 1, stY + 1, 1, 1, starCol)

  // 前景左右沙丘 + 分层海草芦苇 + 滨海小白花，温柔收束构图
  const drawGrassCluster = (gx: number, gy: number, h: number) => {
    p.rect(gx, gy - h, 1, h, foliage)
    p.rect(gx - 2, gy - h + 3, 1, Math.max(2, h - 3), foliageDark)
    p.rect(gx + 2, gy - h + 2, 1, Math.max(2, h - 2), foliageHi)
    p.rect(gx - 3, gy - 2, 7, 2, foliageDark)
  }

  for (let side = 0; side < 2; side++) {
    const base = side ? width : 0
    const dir = side ? -1 : 1
    p.polygon(
      [
        [base, height],
        [base, height - 42],
        [base + dir * 48, height - 28],
        [base + dir * 86, height],
      ],
      mixHex(sand, shade, 0.22),
    )
    p.polygon(
      [
        [base, height],
        [base, height - 24],
        [base + dir * 34, height - 15],
        [base + dir * 60, height],
      ],
      mixHex(sand, shade, 0.34),
    )
    for (let i = 0; i < 14; i++) {
      const gx = Math.round(base + dir * (6 + hash2(i, 397 + side * 7) * 58))
      const gy = height - 4 - Math.round(hash2(i, 409 + side * 11) * 28)
      drawGrassCluster(gx, gy, 6 + (i % 7))
    }
    for (let i = 0; i < 4; i++) {
      const fx = Math.round(base + dir * (12 + i * 13))
      const fy = height - 22 + (i % 3) * 4
      p.rect(fx, fy, 3, 2, mixHex('#fff4e2', shade, m.night * 0.32))
      p.rect(fx + 1, fy - 1, 1, 4, mixHex('#f0b6a6', shade, m.night * 0.32))
    }
  }
}

export function paintSeasideCamp(
  p: PixelArt,
  width: number,
  height: number,
  layout: SeasideCampLayout,
  m: SeasideMood,
  occupants: readonly CampOccupant[],
): void {
  const anchors = seasideCampAnchors(layout)
  drawBeachDetails(p, width, height, layout, m, occupants)
  drawDeckAndBlanket(p, layout, m)
  drawCozyProps(p, layout, anchors, m)
  drawStringLightPosts(p, anchors, m)
}
