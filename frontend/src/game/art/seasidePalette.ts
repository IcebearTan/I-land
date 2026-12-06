import { colorAt, lerpRGB, type RGB } from '../art'
import { isWinterSeason } from '../../visual/season'

export interface SeasideMood {
  skyTop: RGB
  skyMid: RGB
  skyHorizon: RGB
  cloudLit: RGB
  cloudShade: RGB
  seaFar: RGB
  seaMid: RGB
  seaNear: RGB
  foam: RGB
  sand: RGB
  wetSand: RGB
  shade: RGB
  foliage: RGB
  night: number
  warmth: number
  dusk: number
}

export const rgb = (hexStr: string): RGB => [
  parseInt(hexStr.slice(1, 3), 16),
  parseInt(hexStr.slice(3, 5), 16),
  parseInt(hexStr.slice(5, 7), 16),
]

export const toHex = (c: RGB): string =>
  '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')

export const mixHex = (a: string, b: string, t: number): string =>
  toHex(lerpRGB(rgb(a), rgb(b), Math.max(0, Math.min(1, t))))

export const mixRgb = (a: RGB, b: RGB, t: number): string =>
  toHex(lerpRGB(a, b, Math.max(0, Math.min(1, t))))

function makeMood(spec: {
  skyTop: string
  skyMid: string
  skyHorizon: string
  cloudLit: string
  cloudShade: string
  seaFar: string
  seaMid: string
  seaNear: string
  foam: string
  sand: string
  wetSand: string
  shade: string
  foliage: string
  night: number
  warmth: number
  dusk: number
}): SeasideMood {
  return {
    skyTop: rgb(spec.skyTop),
    skyMid: rgb(spec.skyMid),
    skyHorizon: rgb(spec.skyHorizon),
    cloudLit: rgb(spec.cloudLit),
    cloudShade: rgb(spec.cloudShade),
    seaFar: rgb(spec.seaFar),
    seaMid: rgb(spec.seaMid),
    seaNear: rgb(spec.seaNear),
    foam: rgb(spec.foam),
    sand: rgb(spec.sand),
    wetSand: rgb(spec.wetSand),
    shade: rgb(spec.shade),
    foliage: rgb(spec.foliage),
    night: spec.night,
    warmth: spec.warmth,
    dusk: spec.dusk,
  }
}

/** 绒蓝星河月夜：深邃却温润，不发灰死沉。 */
const NIGHT = makeMood({
  skyTop: '#191d3a',
  skyMid: '#263358',
  skyHorizon: '#4e5d84',
  cloudLit: '#607097',
  cloudShade: '#354266',
  seaFar: '#1f3152',
  seaMid: '#2c476b',
  seaNear: '#456a8a',
  foam: '#b8cfe0',
  sand: '#b6a79c',
  wetSand: '#7c7684',
  shade: '#6c687c',
  foliage: '#2f4e48',
  night: 1,
  warmth: 0.15,
  dusk: 0,
})

/** 玫瑰奶油晨曦：柔和清透的早海微光。 */
const DAWN = makeMood({
  skyTop: '#5e6b9c',
  skyMid: '#c698b0',
  skyHorizon: '#ffe09c',
  cloudLit: '#fff0cc',
  cloudShade: '#c698b0',
  seaFar: '#4c6d94',
  seaMid: '#7695b3',
  seaNear: '#a9c7cf',
  foam: '#fff6e4',
  sand: '#ecd1b5',
  wetSand: '#bd9f98',
  shade: '#a08c8f',
  foliage: '#4e8355',
  night: 0.22,
  warmth: 0.78,
  dusk: 0.65,
})

/** 晴朗澄澈海风：温暖明快的星露谷式蓝天金沙。 */
const DAY = makeMood({
  skyTop: '#5aa2d4',
  skyMid: '#99cde4',
  skyHorizon: '#f5efe0',
  cloudLit: '#fffaf0',
  cloudShade: '#c8dce8',
  seaFar: '#316496',
  seaMid: '#4c88b8',
  seaNear: '#7ec0d8',
  foam: '#fffcf4',
  sand: '#f3dcb0',
  wetSand: '#cca97e',
  shade: '#bf9f78',
  foliage: '#5d9b4f',
  night: 0,
  warmth: 0.2,
  dusk: 0,
})

/** 橘子蜜桃晚霞：高饱和却温柔的日落琥珀海。 */
const DUSK = makeMood({
  skyTop: '#4a3d72',
  skyMid: '#c4758c',
  skyHorizon: '#ffbc67',
  cloudLit: '#ffe2a6',
  cloudShade: '#a46482',
  seaFar: '#595584',
  seaMid: '#996d8d',
  seaNear: '#df9d8f',
  foam: '#ffebd0',
  sand: '#efbf95',
  wetSand: '#b9837c',
  shade: '#98727f',
  foliage: '#4b6f4e',
  night: 0.16,
  warmth: 1,
  dusk: 1,
})

const MOOD_STOPS: ReadonlyArray<readonly [number, SeasideMood]> = [
  [0, NIGHT],
  [4.8, NIGHT],
  [6.3, DAWN],
  [8.4, DAY],
  [15.8, DAY],
  [17.8, DUSK],
  [19.1, makeMood({
    skyTop: '#2c2754',
    skyMid: '#74517a',
    skyHorizon: '#dc8a7e',
    cloudLit: '#e8a290',
    cloudShade: '#5d4772',
    seaFar: '#343c67',
    seaMid: '#56547f',
    seaNear: '#8a6f87',
    foam: '#e6c5c2',
    sand: '#c9a696',
    wetSand: '#8d7480',
    shade: '#776378',
    foliage: '#38574b',
    night: 0.65,
    warmth: 0.55,
    dusk: 0.65,
  })],
  [20.4, NIGHT],
  [24, NIGHT],
]

const WINTER_NIGHT = makeMood({
  skyTop: '#141a34',
  skyMid: '#213158',
  skyHorizon: '#475c86',
  cloudLit: '#667ca6',
  cloudShade: '#32446c',
  seaFar: '#182b4c',
  seaMid: '#25426b',
  seaNear: '#3e668c',
  foam: '#d4e6f5',
  sand: '#9eb2c8',
  wetSand: '#687b96',
  shade: '#5a6e8a',
  foliage: '#284548',
  night: 1,
  warmth: 0.12,
  dusk: 0,
})

const WINTER_DAWN = makeMood({
  skyTop: '#53689c',
  skyMid: '#ba9cb8',
  skyHorizon: '#f8e2be',
  cloudLit: '#fdf4e4',
  cloudShade: '#b6a0ba',
  seaFar: '#3d618c',
  seaMid: '#648ab2',
  seaNear: '#9ec2d4',
  foam: '#fafcfe',
  sand: '#e6e2e4',
  wetSand: '#aeb2c0',
  shade: '#929eb4',
  foliage: '#3d6a62',
  night: 0.22,
  warmth: 0.72,
  dusk: 0.65,
})

const WINTER_DAY = makeMood({
  skyTop: '#5686b8',
  skyMid: '#92bcdc',
  skyHorizon: '#e4eff6',
  cloudLit: '#fcfbf7',
  cloudShade: '#c2d8ea',
  seaFar: '#26507d',
  seaMid: '#3f76a6',
  seaNear: '#74aecb',
  foam: '#fafdff',
  sand: '#dde6f0',
  wetSand: '#a6b8ca',
  shade: '#8fa6be',
  foliage: '#3c6b5e',
  night: 0,
  warmth: 0.16,
  dusk: 0,
})

const WINTER_DUSK = makeMood({
  skyTop: '#423c72',
  skyMid: '#b07492',
  skyHorizon: '#f4c694',
  cloudLit: '#fce4c4',
  cloudShade: '#946888',
  seaFar: '#444b7c',
  seaMid: '#7c6a8e',
  seaNear: '#c69aa0',
  foam: '#f8ece2',
  sand: '#e2d0d0',
  wetSand: '#9e8ea0',
  shade: '#847a94',
  foliage: '#3a5856',
  night: 0.16,
  warmth: 0.92,
  dusk: 1,
})

const WINTER_MOOD_STOPS: ReadonlyArray<readonly [number, SeasideMood]> = [
  [0, WINTER_NIGHT],
  [4.8, WINTER_NIGHT],
  [6.3, WINTER_DAWN],
  [8.4, WINTER_DAY],
  [15.8, WINTER_DAY],
  [17.8, WINTER_DUSK],
  [19.1, makeMood({
    skyTop: '#242552',
    skyMid: '#64527e',
    skyHorizon: '#c88c90',
    cloudLit: '#deb0a8',
    cloudShade: '#524874',
    seaFar: '#2b3864',
    seaMid: '#48527e',
    seaNear: '#766f8e',
    foam: '#dce0ea',
    sand: '#bcc0ce',
    wetSand: '#7c8296',
    shade: '#687088',
    foliage: '#2f4d4f',
    night: 0.65,
    warmth: 0.48,
    dusk: 0.65,
  })],
  [20.4, WINTER_NIGHT],
  [24, WINTER_NIGHT],
]

export function seasideMoodAt(hour: number, winter: boolean = isWinterSeason()): SeasideMood {
  const stops = winter ? WINTER_MOOD_STOPS : MOOD_STOPS
  const h = ((hour % 24) + 24) % 24
  let idx = stops.findIndex(([at]) => at > h)
  if (idx <= 0) idx = stops.length - 1
  const [aHour, a] = stops[idx - 1]
  const [bHour, b] = stops[idx]
  const raw = bHour === aHour ? 0 : (h - aHour) / (bHour - aHour)
  const t = raw * raw * (3 - 2 * raw) // smoothstep transition
  const lerpNum = (x: number, y: number) => x + (y - x) * t
  return {
    skyTop: lerpRGB(a.skyTop, b.skyTop, t),
    skyMid: lerpRGB(a.skyMid, b.skyMid, t),
    skyHorizon: lerpRGB(a.skyHorizon, b.skyHorizon, t),
    cloudLit: lerpRGB(a.cloudLit, b.cloudLit, t),
    cloudShade: lerpRGB(a.cloudShade, b.cloudShade, t),
    seaFar: lerpRGB(a.seaFar, b.seaFar, t),
    seaMid: lerpRGB(a.seaMid, b.seaMid, t),
    seaNear: lerpRGB(a.seaNear, b.seaNear, t),
    foam: lerpRGB(a.foam, b.foam, t),
    sand: lerpRGB(a.sand, b.sand, t),
    wetSand: lerpRGB(a.wetSand, b.wetSand, t),
    shade: lerpRGB(a.shade, b.shade, t),
    foliage: lerpRGB(a.foliage, b.foliage, t),
    night: lerpNum(a.night, b.night),
    warmth: lerpNum(a.warmth, b.warmth),
    dusk: lerpNum(a.dusk, b.dusk),
  }
}

export function skyColorAt(mood: SeasideMood, t: number): RGB {
  return colorAt(
    [
      [0, mood.skyTop],
      [0.52, mood.skyMid],
      [1, mood.skyHorizon],
    ],
    Math.max(0, Math.min(1, t)),
  )
}

export function seaColorAt(mood: SeasideMood, t: number): RGB {
  return colorAt(
    [
      [0, mood.seaFar],
      [0.48, mood.seaMid],
      [1, mood.seaNear],
    ],
    Math.max(0, Math.min(1, t)),
  )
}

export interface CelestialBody {
  isSun: boolean
  x: number
  y: number
  visible: boolean
  radius: number
  halfHeight: number
  visibleRatio: number
  horizonGlow: number
  reflectionStrength: number
  lightHex: string
  coreHex: string
}

export function celestialAt(width: number, horizon: number, hour: number): CelestialBody {
  const h = ((hour % 24) + 24) % 24
  const isSun = h >= 5.3 && h < 18.9
  const progress = isSun ? (h - 5.3) / 13.6 : ((h - 18.9 + 24) % 24) / 10.4
  const clampedProgress = Math.max(0, Math.min(1, progress))
  const x = Math.round(width * (0.11 + 0.78 * clampedProgress))
  const halfHeight = isSun ? 16 : 9
  const sink = halfHeight + 3
  const peakLift = Math.max(24, horizon * (isSun ? 0.74 : 0.70))
  const elevation = Math.sin(Math.PI * clampedProgress)
  const y = horizon + sink - elevation * (peakLift + sink)

  const visibleHeight = Math.max(0, Math.min(halfHeight * 2, horizon - (y - halfHeight)))
  const visibleRatio = visibleHeight / (halfHeight * 2)
  const visible = visibleHeight > 0.5

  // Distance above horizon (>0 in sky, <0 below horizon); produces soft dawn/dusk glow near the waterline
  const above = horizon - y
  let horizonGlow = 0
  if (above >= 0) {
    const band = Math.max(28, horizon * 0.44)
    const u = Math.max(0, 1 - above / band)
    horizonGlow = u * u * (3 - 2 * u)
  } else {
    const underBand = halfHeight + 5
    const u = Math.max(0, 1 + above / underBand)
    horizonGlow = u * u
  }

  const belowCutoff = y >= horizon + halfHeight + 3 ? 0 : 1
  const reflectionStrength = belowCutoff * Math.min(1, visibleRatio * 1.25 + horizonGlow * 0.42)

  const lightHex = isSun
    ? mixHex('#ffe094', '#ff9f58', horizonGlow * 0.92)
    : mixHex('#eaf0fa', '#f7ead6', horizonGlow * 0.55)
  const coreHex = isSun
    ? mixHex('#fff7dc', '#ffdfa8', horizonGlow * 0.85)
    : mixHex('#fffdf6', '#fff2dc', horizonGlow * 0.45)

  return {
    isSun,
    x,
    y,
    visible,
    radius: isSun ? 10 : 7,
    halfHeight,
    visibleRatio,
    horizonGlow,
    reflectionStrength,
    lightHex,
    coreHex,
  }
}
