import { bayer, hash2, type RGB } from '../art'
import { isWinterSeason } from '../../visual/season'
import { seasideMoodAt } from './seasidePalette'
import { groveLayout } from './groveNavigation'

function hexRgb(hex: string): RGB {
  const h = hex.startsWith('#') ? hex.slice(1) : hex
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const u = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ]
}

function rgbToTint(c: RGB): number {
  return (c[0] << 16) | (c[1] << 8) | c[2]
}

/** 计算《古树荫下》16-bit PNG 精灵（古树/叶冠/地毯/茶座/罐灯）在当前时段的和谐昼夜着色值。 */
export function groveSpriteTints(hour: number): {
  foliage: number
  props: number
  lantern: number
} {
  const m = seasideMoodAt(hour)
  const dayWhite: RGB = [255, 255, 255]
  const foliageDusk: RGB = [252, 214, 174]
  const foliageNight: RGB = [118, 144, 186]
  const propsDusk: RGB = [255, 222, 188]
  const propsNight: RGB = [142, 162, 198]
  const lanternGlow: RGB = [255, 245, 224]

  const foliage = lerpRgb(lerpRgb(dayWhite, foliageDusk, m.dusk * 0.92), foliageNight, m.night * 0.96)
  const props = lerpRgb(lerpRgb(dayWhite, propsDusk, m.dusk * 0.9), propsNight, m.night * 0.92)
  const lantern = lerpRgb(dayWhite, lanternGlow, Math.max(m.dusk, m.night))

  return {
    foliage: rgbToTint(foliage),
    props: rgbToTint(props),
    lantern: rgbToTint(lantern),
  }
}

/**
 * 16-bit 精修《古树荫下》环境基底：
 * 4×4 Bayer 抖动天空 + 远景轻云/夜星 + 三层空气透视像素远林 +
 * 有机 Bayer 抖动斑驳树荫草甸 + 草簇野花落叶 + 肌理苔藓石板步石。
 */
export function paintGroveBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hour: number,
): void {
  const m = seasideMoodAt(hour)
  const winter = isWinterSeason()
  const layout = groveLayout(width, height)
  const { center: cx, rootY, seatY } = layout
  const dusk = m.dusk
  const night = m.night

  const tone = (dayH: string, duskH: string, nightH: string): RGB =>
    lerpRgb(lerpRgb(hexRgb(dayH), hexRgb(duskH), dusk * 0.9), hexRgb(nightH), night)

  const img = ctx.createImageData(width, height)
  const data = img.data
  const setPx = (x: number, y: number, c: RGB) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return
    const idx = (y * width + x) * 4
    data[idx] = c[0]
    data[idx + 1] = c[1]
    data[idx + 2] = c[2]
    data[idx + 3] = 255
  }

  // 1. 4×4 Bayer 有序抖动像素天空
  const skyStops: RGB[] = winter
    ? [
        tone('#5884b4', '#585182', '#131d34'),
        tone('#7aa4ce', '#986a86', '#1c2c4c'),
        tone('#a4c6e0', '#d89886', '#283d64'),
        tone('#cde0ee', '#f2cba0', '#354f78'),
        tone('#e8f1f7', '#fae2be', '#435f88'),
      ]
    : [
        tone('#6ea7cf', '#6b5c8a', '#172238'),
        tone('#8ec0de', '#b5727b', '#20304d'),
        tone('#b4dbe5', '#e89f74', '#2c4063'),
        tone('#daf0e8', '#fad28e', '#374f73'),
        tone('#f5f5e0', '#ffebb5', '#435c7d'),
      ]
  const skyH = Math.min(height, rootY + 4)
  for (let y = 0; y < skyH; y++) {
    const t = (y / Math.max(1, skyH - 1)) * (skyStops.length - 1)
    const idx = Math.min(skyStops.length - 2, Math.floor(t))
    const frac = t - idx
    const c0 = skyStops[idx]
    const c1 = skyStops[idx + 1]
    for (let x = 0; x < width; x++) {
      setPx(x, y, frac > bayer(x, y) ? c1 : c0)
    }
  }

  // 夜晚柔和像素星空 / 白日黄昏远景轻云
  if (night > 0.45) {
    const starA = hexRgb('#fff6cf')
    const starB = hexRgb('#c5daf5')
    const starGlow = hexRgb('#88a5cc')
    const starCount = Math.max(24, Math.round(width * 0.12))
    for (let i = 0; i < starCount; i++) {
      const sx = Math.floor(hash2(i, 17) * width)
      const sy = Math.floor(hash2(i, 43) * Math.max(12, rootY - 24))
      setPx(sx, sy, i % 3 === 0 ? starA : starB)
      if (i % 7 === 0) {
        setPx(sx + 1, sy, starGlow)
        setPx(sx, sy + 1, starGlow)
      }
    }
  } else {
    const cloudHi = tone('#fffdf5', '#ffebd0', '#3a4d6b')
    const cloudMid = tone('#e8f2f7', '#f2c19c', '#2d3d59')
    const cloudSh = tone('#c7dfec', '#cc8f82', '#22304a')
    const clouds: ReadonlyArray<{ fx: number; fy: number; puffs: ReadonlyArray<readonly [number, number, number, number]> }> = [
      { fx: 0.16, fy: 0.34, puffs: [[0, 2, 14, 5], [10, 0, 12, 6], [22, 3, 11, 4]] },
      { fx: 0.77, fy: 0.30, puffs: [[0, 2, 13, 5], [12, 0, 14, 6], [24, 3, 10, 4]] },
      { fx: 0.54, fy: 0.40, puffs: [[0, 1, 10, 3], [9, 0, 9, 4], [17, 2, 8, 3]] },
    ]
    for (const cl of clouds) {
      const bx = Math.round(width * cl.fx)
      const by = Math.round(height * cl.fy)
      for (const [ox, oy, rx, ry] of cl.puffs) {
        for (let dy = -ry; dy <= ry + 1; dy++) {
          for (let dx = -rx; dx <= rx; dx++) {
            const nx = bx + ox + dx
            const ny = by + oy + dy
            if (ny >= rootY - 10) continue
            if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) {
              setPx(nx, ny, dy > ry * 0.42 ? cloudSh : dy < -ry * 0.15 ? cloudHi : cloudMid)
            }
          }
        }
      }
    }
  }

  // 2. 三层空气透视远景森林与丘陵剪影
  const farRidge = winter ? tone('#8aa8c4', '#867890', '#1d2d44') : tone('#7daea3', '#8a7076', '#1d2e42')
  const farRidgeHi = winter ? tone('#dce9f5', '#e4d4cc', '#465d7c') : tone('#96c2b4', '#a8837e', '#263a52')
  const midDark = winter ? tone('#3a5c62', '#4a4e58', '#152536') : tone('#4c8056', '#5e5c4a', '#172936')
  const midMid = winter ? tone('#547b7e', '#68686d', '#1f3446') : tone('#629a62', '#786e51', '#1e3440')
  const midHi = winter ? tone('#dbe8f4', '#e8d4c8', '#526b88') : tone('#7cb46e', '#948056', '#27414d')
  const bushOut = winter ? tone('#243e3c', '#2e383b', '#101d28') : tone('#2f593b', '#3a4332', '#101e29')
  const bushDark = winter ? tone('#30544e', '#3d4c4b', '#162834') : tone('#3e7045', '#4c5439', '#152833')
  const bushMid = winter ? tone('#467366', '#55655f', '#203744') : tone('#568e4f', '#666b41', '#1d353e')
  const bushHi = winter ? tone('#e6f0f8', '#f0dcd0', '#607a98') : tone('#79b05c', '#8c844c', '#28464c')

  for (let x = 0; x < width; x++) {
    const baseH = rootY - 24 + Math.round(Math.sin(x * 0.018 + 0.4) * 7 + Math.cos(x * 0.009) * 5)
    const notch = x % 4 < 3 ? -Math.floor(hash2(x >> 2, 11) * 3) : 0
    const ry = Math.max(0, baseH + notch)
    for (let y = ry; y < skyH; y++) {
      setPx(x, y, y - ry < 2 && hash2(x, y) > 0.35 ? farRidgeHi : farRidge)
    }

    const hillY = rootY - 12 + Math.round(Math.sin(x * 0.028 + 2.0) * 5 + Math.sin(x * 0.08 + 0.6) * 2.5)
    const crown = Math.round(Math.abs(Math.sin(x * 0.14 + Math.floor(x / 18) * 1.1)) * 5)
    const ty = Math.max(0, hillY - crown)
    for (let y = ty; y < skyH; y++) {
      const d = y - ty
      const c = d < 2 ? (x % 3 !== 0 ? midHi : midMid) : d < 6 ? (bayer(x, y) > 0.35 ? midMid : midDark) : midDark
      setPx(x, y, c)
    }
  }

  // 两侧林缘灌木丛剪影
  const shrubs: ReadonlyArray<readonly [number, number, number, number]> = [
    [16, rootY - 3, 22, 11],
    [42, rootY - 1, 16, 8],
    [width - 16, rootY - 3, 22, 11],
    [width - 42, rootY - 1, 16, 8],
  ]
  for (const [sx, sy, rx, ry] of shrubs) {
    for (let dy = -ry - 1; dy <= ry; dy++) {
      for (let dx = -rx - 1; dx <= rx + 1; dx++) {
        const nx = sx + dx
        const ny = sy + dy
        if (ny >= rootY + 5) continue
        const bump = (hash2(nx >> 1, ny >> 1) - 0.5) * 0.28
        const dist = (dx / rx) ** 2 + (dy / ry) ** 2 + bump
        if (dist <= 1.05) {
          const col =
            dist > 0.86
              ? bushOut
              : dy < -ry * 0.25 && dx < rx * 0.35 && hash2(nx, ny) > 0.3
                ? bushHi
                : dy > ry * 0.25
                  ? bushDark
                  : bushMid
          setPx(nx, ny, col)
        }
      }
    }
  }

  // 3. 星露谷草甸（冬日自动切换 4×4 Bayer 积雪林地）与有机古树斑驳树荫
  const gSun = winter ? tone('#fcfaf5', '#fce6d4', '#7089a8') : tone('#9fd071', '#ad9f5a', '#304f4a')
  const gLit = winter ? tone('#ebf2f8', '#f0d8c8', '#5c7696') : tone('#82ba60', '#8e8c50', '#264241')
  const gMid = winter ? tone('#d4e4f2', '#d8c2bc', '#4a6484') : tone('#679f51', '#707746', '#1d3538')
  const gSh1 = winter ? tone('#b4cde4', '#b4a4ae', '#385170') : tone('#4d8244', '#55613c', '#162a30')
  const gSh2 = winter ? tone('#93b2d0', '#92889c', '#293f5c') : tone('#396838', '#3f4c32', '#102028')
  const gDeep = winter ? tone('#7393b6', '#726e88', '#1d3048') : tone('#2a502d', '#2f3b28', '#0c1820')
  const meadowRamp: RGB[] = [gSun, gLit, gMid, gSh1, gSh2, gDeep]

  const shadeRx = Math.min(width * 0.44, 138)
  const shadeRy = 36
  const shadeCy = rootY + 15

  for (let y = Math.max(0, rootY - 3); y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ang = Math.atan2((y - shadeCy) / shadeRy, (x - cx) / shadeRx)
      const wobble = 1 + Math.sin(ang * 7 + 0.5) * 0.08 + Math.cos(ang * 11 - 0.8) * 0.05
      const ell = Math.hypot((x - cx) / shadeRx, (y - shadeCy) / shadeRy) / wobble
      const patch = (Math.sin(x * 0.045 + y * 0.03) * 0.5 + Math.cos(x * 0.02 - y * 0.06) * 0.5) * 0.28

      let val: number
      if (ell < 0.52) val = 4.65 - ell * 0.7
      else if (ell < 0.82) val = 3.2 + ((0.82 - ell) / 0.3) * 1.1
      else if (ell < 1.08) val = 1.65 + ((1.08 - ell) / 0.26) * 1.55
      else val = 1.15 - Math.max(0, (y - (rootY + 24)) / 90) * 0.55 + patch

      if (y < rootY + 4 && ell > 0.9) val -= 0.35
      if (night < 0.5 && ell > 0.45 && ell < 0.95) {
        if (Math.sin(x * 0.16 + 0.8) * Math.cos(y * 0.26 - 0.3) > 0.78) val -= 1.15
      }

      const clamped = Math.max(0, Math.min(meadowRamp.length - 1.001, val))
      const idx = Math.floor(clamped)
      setPx(x, y, clamped - idx > bayer(x, y) ? meadowRamp[idx + 1] : meadowRamp[idx])
    }
  }

  // 3b. 手工像素草簇、野花与树荫落叶（凛冬改为雪丘细纹与少量冬青小红果枝）
  if (!winter) {
    const tuftCount = Math.max(48, Math.round(width * 0.24))
    for (let i = 0; i < tuftCount; i++) {
      const gx = 8 + Math.floor(hash2(i, 101) * Math.max(16, width - 16))
      const gy = rootY + 4 + Math.floor(hash2(i, 211) * Math.max(16, height - rootY - 10))
      if (Math.abs(gx - cx) < 40 && Math.abs(gy - seatY) < 18) continue
      if (Math.abs(gx - cx) < 19 && gy > seatY + 18) continue
      const inShade = Math.hypot((gx - cx) / shadeRx, (gy - shadeCy) / shadeRy) < 0.95
      const cDk = inShade ? gDeep : gSh1
      const cHi = inShade ? gMid : gSun
      setPx(gx, gy, cDk); setPx(gx + 1, gy, cDk); setPx(gx + 2, gy, cDk)
      setPx(gx, gy - 1, cHi); setPx(gx + 2, gy - 1, cHi)
      if (i % 3 === 0) setPx(gx + 1, gy - 2, cHi)
    }

    const flowers: ReadonlyArray<readonly [RGB, RGB]> = [
      [tone('#fff9e6', '#fae0b8', '#7d8fa3'), tone('#f2c85b', '#e3a64b', '#5c6d82')],
      [tone('#ffe07d', '#f0b458', '#6f8096'), tone('#fff7d1', '#fae2a8', '#8fa2b8')],
      [tone('#ebd4f5', '#d9adc2', '#687094'), tone('#fff5ff', '#f2d6e0', '#848eb0')],
    ]
    for (let i = 0; i < 20; i++) {
      const fx = 12 + Math.floor(hash2(i, 307) * Math.max(24, width - 24))
      const fy = rootY + 10 + Math.floor(hash2(i, 409) * Math.max(16, height - rootY - 18))
      if (Math.abs(fx - cx) < 42 && Math.abs(fy - seatY) < 20) continue
      if (Math.abs(fx - cx) < 20 && fy > seatY + 16) continue
      const [petal, centerC] = flowers[i % flowers.length]
      setPx(fx, fy + 1, gSh2); setPx(fx - 1, fy + 1, gSh1); setPx(fx + 1, fy + 1, gSh1)
      setPx(fx, fy, centerC)
      setPx(fx - 1, fy, petal); setPx(fx + 1, fy, petal); setPx(fx, fy - 1, petal)
    }

    const leafA = tone('#c99448', '#be7c3e', '#3d4644')
    const leafB = tone('#a16c34', '#965b2e', '#2d383b')
    for (const [dx, dy] of [[-56, 20], [-36, 32], [-18, 42], [34, 28], [58, 16], [44, 44], [-64, 46]] as const) {
      const lx = cx + dx
      const ly = rootY + dy
      setPx(lx, ly, leafA); setPx(lx + 1, ly, leafA); setPx(lx + 1, ly + 1, leafB)
    }
  } else {
    // 凛冬雪地柔和微霜晶光点与零星冬青小枝
    const hollyLeaf = tone('#325b4e', '#40504d', '#1c323e')
    const hollyBerry = tone('#c84e46', '#c4524a', '#7c3c48')
    for (let i = 0; i < 12; i++) {
      const fx = 14 + Math.floor(hash2(i, 307) * Math.max(24, width - 24))
      const fy = rootY + 10 + Math.floor(hash2(i, 409) * Math.max(16, height - rootY - 18))
      if (Math.abs(fx - cx) < 48 && Math.abs(fy - seatY) < 22) continue
      if (Math.abs(fx - cx) < 22 && fy > seatY + 16) continue
      setPx(fx - 1, fy + 1, hollyLeaf); setPx(fx + 1, fy + 1, hollyLeaf); setPx(fx, fy, hollyBerry)
    }
  }

  // 4. 质感暖色苔藓石板步石小径
  const stOut = tone('#6e5f4d', '#66503f', '#242e3b')
  const stSh = tone('#a8997f', '#997d60', '#3c4a59')
  const stMid = tone('#cfc1a3', '#c2a27d', '#516170')
  const stHi = tone('#ebe0c8', '#dfc29b', '#6c7d8c')
  const stCrack = tone('#8c7c65', '#80664d', '#303d4c')
  const stepCount = Math.max(3, Math.floor((height - (seatY + 26)) / 14))
  for (let i = 0; i < stepCount; i++) {
    const sy = seatY + 27 + i * 14
    if (sy > height - 7) break
    const sx = cx + (i % 2 === 0 ? -5 : 6)
    const rx = i % 2 === 0 ? 13 : 14
    const ry = 5
    for (let dy = -ry + 1; dy <= ry + 2; dy++) {
      for (let dx = -rx; dx <= rx + 1; dx++) {
        if ((dx / (rx + 0.5)) ** 2 + ((dy - 1) / (ry + 0.5)) ** 2 <= 1) setPx(sx + dx, sy + dy, gDeep)
      }
    }
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const asym = (dx / rx) ** 2 + (dy / ry) ** 2 + Math.sin(dx * 0.4 + sx) * 0.08
        if (asym <= 1) {
          const col =
            asym > 0.78 || dy === ry
              ? stOut
              : dy >= ry - 1 || dx > rx * 0.55
                ? stSh
                : dy <= -ry + 1 && dx < rx * 0.45
                  ? stHi
                  : hash2(sx + dx, sy + dy) > 0.84
                    ? stHi
                    : stMid
          setPx(sx + dx, sy + dy, col)
        }
      }
    }
    setPx(sx - 2, sy, stCrack); setPx(sx - 1, sy + 1, stCrack); setPx(sx + 4, sy - 1, stCrack)
    setPx(sx - rx + 1, sy + 1, gSh1); setPx(sx - rx, sy, gMid)
    setPx(sx + rx - 1, sy + 2, gSh1); setPx(sx + rx, sy + 1, gMid)
  }

  ctx.putImageData(img, 0, 0)
}
