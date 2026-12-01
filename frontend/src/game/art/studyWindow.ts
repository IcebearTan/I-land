import type Phaser from 'phaser'
import { isWinterSeason } from '../../visual/season'
import { STUDY_LAYOUT } from './studyLayout'

export const STUDY_WINDOW_KEY = 'study-window-bayer-v1'

const W = STUDY_LAYOUT.window.w
const H = STUDY_LAYOUT.window.h
const HORIZON = 48
const CELESTIAL_X = 24

type RGB = readonly [number, number, number]

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const

interface StudyWindowMood {
  sky: readonly [RGB, RGB, RGB, RGB]
  sea: readonly [RGB, RGB, RGB, RGB]
  cloudHi: RGB
  cloudSh: RGB
  capeDark: RGB
  capeHi: RGB
  glint: RGB
  night: number
  dusk: number
}

const DAY_MOOD: StudyWindowMood = {
  sky: [[0x56, 0x97, 0xca], [0x7b, 0xb8, 0xde], [0xa9, 0xd7, 0xec], [0xdb, 0xef, 0xf5]],
  sea: [[0x35, 0x67, 0x96], [0x45, 0x7e, 0xad], [0x5e, 0x99, 0xc2], [0x7c, 0xb6, 0xd6]],
  cloudHi: [0xfd, 0xf6, 0xe9],
  cloudSh: [0xc9, 0xde, 0xec],
  capeDark: [0x3d, 0x69, 0x56],
  capeHi: [0x62, 0x96, 0x64],
  glint: [0xee, 0xf8, 0xfc],
  night: 0,
  dusk: 0,
}

const WINTER_DAY_MOOD: StudyWindowMood = {
  sky: [[0x58, 0x84, 0xb4], [0x7e, 0xa8, 0xd0], [0xb0, 0xd0, 0xe6], [0xde, 0xec, 0xf4]],
  sea: [[0x24, 0x48, 0x6e], [0x34, 0x5e, 0x88], [0x4c, 0x7e, 0xa8], [0x72, 0xa4, 0xc8]],
  cloudHi: [0xfc, 0xfa, 0xf5],
  cloudSh: [0xc2, 0xd8, 0xea],
  capeDark: [0xa4, 0xbf, 0xda],
  capeHi: [0xf4, 0xf8, 0xfc],
  glint: [0xe6, 0xf4, 0xfc],
  night: 0,
  dusk: 0,
}

const WINTER_DUSK_MOOD: StudyWindowMood = {
  sky: [[0x48, 0x4b, 0x80], [0x92, 0x66, 0x88], [0xd4, 0x98, 0x88], [0xf4, 0xd2, 0xa4]],
  sea: [[0x32, 0x40, 0x6c], [0x50, 0x58, 0x82], [0x82, 0x76, 0x92], [0xb8, 0x9c, 0x9c]],
  cloudHi: [0xfc, 0xe2, 0xc2],
  cloudSh: [0xb4, 0x82, 0x92],
  capeDark: [0x8c, 0x92, 0xb0],
  capeHi: [0xf0, 0xe4, 0xde],
  glint: [0xff, 0xe6, 0xc4],
  night: 0.25,
  dusk: 1,
}

const WINTER_NIGHT_MOOD: StudyWindowMood = {
  sky: [[0x14, 0x1c, 0x38], [0x1e, 0x2c, 0x52], [0x2c, 0x40, 0x6c], [0x3d, 0x56, 0x84]],
  sea: [[0x16, 0x26, 0x44], [0x20, 0x36, 0x5e], [0x2e, 0x4c, 0x7a], [0x40, 0x64, 0x92]],
  cloudHi: [0x56, 0x6c, 0x9a],
  cloudSh: [0x34, 0x48, 0x70],
  capeDark: [0x6e, 0x84, 0xa8],
  capeHi: [0xc6, 0xd8, 0xec],
  glint: [0xd6, 0xe8, 0xfc],
  night: 1,
  dusk: 0,
}

const DUSK_MOOD: StudyWindowMood = {
  sky: [[0x57, 0x52, 0x85], [0xa6, 0x65, 0x78], [0xe0, 0x94, 0x6c], [0xf7, 0xca, 0x88]],
  sea: [[0x48, 0x4e, 0x78], [0x6d, 0x5e, 0x82], [0xa8, 0x74, 0x78], [0xd9, 0x9a, 0x72]],
  cloudHi: [0xfd, 0xdc, 0xa8],
  cloudSh: [0xc9, 0x7c, 0x76],
  capeDark: [0x3d, 0x35, 0x50],
  capeHi: [0x69, 0x4e, 0x58],
  glint: [0xff, 0xe2, 0xa4],
  night: 0.25,
  dusk: 1,
}

const NIGHT_MOOD: StudyWindowMood = {
  sky: [[0x18, 0x1e, 0x3c], [0x22, 0x2c, 0x52], [0x2d, 0x3c, 0x68], [0x3b, 0x4e, 0x7c]],
  sea: [[0x1a, 0x26, 0x46], [0x23, 0x34, 0x5c], [0x2e, 0x46, 0x74], [0x3b, 0x58, 0x88]],
  cloudHi: [0x53, 0x66, 0x94],
  cloudSh: [0x34, 0x44, 0x6c],
  capeDark: [0x1b, 0x24, 0x3d],
  capeHi: [0x2d, 0x3d, 0x54],
  glint: [0xc9, 0xdc, 0xf5],
  night: 1,
  dusk: 0,
}

const STARS: ReadonlyArray<readonly [number, number]> = [
  [8, 7], [15, 16], [34, 6], [38, 19], [10, 31], [31, 35],
  [50, 8], [62, 14], [74, 6], [56, 29], [79, 32], [68, 20],
  [92, 9], [104, 15], [116, 7], [98, 28], [118, 22], [89, 18],
]

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ]
}

function blendMood(a: StudyWindowMood, b: StudyWindowMood, t: number): StudyWindowMood {
  return {
    sky: [mixRgb(a.sky[0], b.sky[0], t), mixRgb(a.sky[1], b.sky[1], t), mixRgb(a.sky[2], b.sky[2], t), mixRgb(a.sky[3], b.sky[3], t)],
    sea: [mixRgb(a.sea[0], b.sea[0], t), mixRgb(a.sea[1], b.sea[1], t), mixRgb(a.sea[2], b.sea[2], t), mixRgb(a.sea[3], b.sea[3], t)],
    cloudHi: mixRgb(a.cloudHi, b.cloudHi, t),
    cloudSh: mixRgb(a.cloudSh, b.cloudSh, t),
    capeDark: mixRgb(a.capeDark, b.capeDark, t),
    capeHi: mixRgb(a.capeHi, b.capeHi, t),
    glint: mixRgb(a.glint, b.glint, t),
    night: a.night + (b.night - a.night) * t,
    dusk: a.dusk + (b.dusk - a.dusk) * t,
  }
}

function windowMoodAt(hour: number, winter: boolean): StudyWindowMood {
  const day = winter ? WINTER_DAY_MOOD : DAY_MOOD
  const dusk = winter ? WINTER_DUSK_MOOD : DUSK_MOOD
  const night = winter ? WINTER_NIGHT_MOOD : NIGHT_MOOD
  const h = ((hour % 24) + 24) % 24
  if (h < 5 || h >= 20.5) return night
  if (h < 6.75) return blendMood(night, dusk, (h - 5) / 1.75)
  if (h < 8.5) return blendMood(dusk, day, (h - 6.75) / 1.75)
  if (h < 16.5) return day
  if (h < 18.5) return blendMood(day, dusk, (h - 16.5) / 2)
  return blendMood(dusk, night, (h - 18.5) / 2)
}

function css(c: RGB): string {
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

function parseHex(hex: string): RGB {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return [0xff, 0xd9, 0x8a]
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function bayerPick(x: number, y: number, ramp: readonly [RGB, RGB, RGB, RGB], t: number): RGB {
  const clamped = Math.max(0, Math.min(0.9999, t))
  const scaled = clamped * 3
  const idx = Math.floor(scaled)
  const frac = scaled - idx
  const thresh = (BAYER4[y & 3][x & 3] + 0.5) / 16
  return ramp[Math.min(3, idx + (frac > thresh ? 1 : 0))]
}

/**
 * 16-bit 4×4 Bayer 三联全景海景窗（128×82，对齐 STUDY_LAYOUT.window）：
 * 与一楼 interiorWindow.ts 同源天海色阶；日/月反光严格垂直对齐左窗格天体光源，
 * 远岸灯塔同步 /api/lighthouse 实时灯色并在塔下海面投出闪烁倒影。
 */
export function paintStudyWindow(scene: Phaser.Scene, hour: number, beat: number, lighthouseHex: string): void {
  const tex = scene.textures.exists(STUDY_WINDOW_KEY)
    ? (scene.textures.get(STUDY_WINDOW_KEY) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(STUDY_WINDOW_KEY, W, H)!
  const ctx = tex.getContext()
  const winter = isWinterSeason()
  const m = windowMoodAt(hour, winter)

  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  // 1. 4×4 Bayer 天空（y=0..47）
  for (let y = 0; y < HORIZON; y++) {
    const t = y / (HORIZON - 1)
    for (let x = 0; x < W; x++) {
      px(x, y, 1, 1, css(bayerPick(x, y, m.sky, t)))
    }
  }

  // 2. 繁星弯月（夜）或 16-bit 浮云与低垂落日（昼/昏）
  if (m.night > 0.55) {
    STARS.forEach(([sx, sy], i) => {
      const bright = (i + beat) % 4 === 0
      px(sx, sy, 1, 1, bright ? '#fff8df' : '#cbd4ee')
    })
    const mx = CELESTIAL_X, my = 13
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        if (dx * dx + dy * dy <= 20 && (dx - 2) * (dx - 2) + (dy + 1) * (dy + 1) > 13) {
          px(mx + dx, my + dy, 1, 1, dx < 0 ? '#fff8df' : '#ebdeb8')
        }
      }
    }
  } else {
    const cHi = css(m.cloudHi), cSh = css(m.cloudSh)
    const drift = Math.floor(beat / 6) % 24
    const clouds: ReadonlyArray<readonly [number, number, number]> = [
      [8 + (drift % 14), 13, 24],
      [56 - (drift % 10), 18, 28],
      [92 + (drift % 8), 10, 22],
    ]
    for (const [cx, cy, cw] of clouds) {
      px(cx + 5, cy - 3, cw - 10, 2, cHi)
      px(cx + 2, cy - 1, cw - 4, 2, cHi)
      px(cx, cy + 1, cw, 2, cHi)
      px(cx + 2, cy + 3, cw - 4, 1, cSh)
      px(cx + 6, cy + 2, cw - 12, 1, cSh)
    }
    if (m.dusk > 0.45) {
      const sx = CELESTIAL_X, sy = HORIZON - 5
      for (let dy = -6; dy <= 5; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
          const d2 = dx * dx + dy * dy
          if (d2 <= 28 && sy + dy < HORIZON) {
            px(sx + dx, sy + dy, 1, 1, d2 <= 10 ? '#fff6cc' : dy < 1 ? '#ffda84' : '#f5a662')
          }
        }
      }
    }
  }

  // 3. 4×4 Bayer 海面（y=48..81）
  for (let y = HORIZON; y < H; y++) {
    const t = (y - HORIZON) / (H - 1 - HORIZON)
    const seaT = m.dusk > 0.5 ? 1 - 0.72 * t : 0.18 + 0.82 * t
    for (let x = 0; x < W; x++) {
      px(x, y, 1, 1, css(bayerPick(x, y, m.sea, seaT)))
    }
  }

  // 4. 严格垂直对齐日/月光源的海面水路 + 轻微波光
  const shimmer = beat % 2
  const glintCol = css(m.glint)
  if (m.night > 0.55) {
    for (const [wy, ww] of [[51, 9], [55, 11], [59, 8], [64, 10], [69, 7], [74, 6], [78, 4]] as const) {
      const shift = (wy % 2 === 0 ? shimmer : -shimmer)
      px(CELESTIAL_X - Math.floor(ww / 2) + shift, wy, ww, 1, wy < 62 ? '#e6efff' : '#b9cde8')
    }
  } else if (m.dusk > 0.45) {
    for (const [wy, ww] of [[50, 14], [53, 16], [57, 13], [61, 12], [66, 10], [71, 8], [76, 6]] as const) {
      const shift = (wy % 2 === 0 ? shimmer : -shimmer)
      px(CELESTIAL_X - Math.floor(ww / 2) + shift, wy, ww, 1, wy < 60 ? '#ffe8a3' : '#f2bd78')
    }
  } else {
    const waveShift = (beat % 4)
    for (const [gx, gy, gw] of [
      [22, 52, 8], [44, 54, 7], [28, 57, 10], [62, 59, 6], [18, 63, 9],
      [46, 65, 8], [82, 62, 6], [32, 69, 9], [66, 72, 7], [24, 76, 7], [96, 74, 6],
    ] as const) {
      px(gx + ((gy % 3 === 0 ? 1 : -1) * (waveShift % 2)), gy, gw, 1, glintCol)
    }
  }
  for (const [gx, gy, gw] of [[52, 53, 5], [76, 56, 6], [108, 60, 5], [58, 68, 6], [112, 71, 5]] as const) {
    px(gx + (gy % 2 === 0 ? shimmer : 0), gy, gw, 1, glintCol)
  }

  // 5. 远岸双岬与红白条纹灯塔信号塔（同步 /api/lighthouse）
  const cDark = css(m.capeDark), cHi = css(m.capeHi)
  for (let x = 4; x < 24; x++) {
    const h = 1 + Math.round(Math.sin(((x - 4) / 19) * Math.PI) * 2.4)
    px(x, HORIZON - h, 1, h + 1, cDark)
    px(x, HORIZON - h, 1, 1, cHi)
  }
  const capeX = W - 32
  for (let x = capeX - 10; x < Math.min(W, capeX + 28); x++) {
    const h = 1 + Math.round(Math.sin(((x - (capeX - 10)) / 37) * Math.PI) * 4.2)
    px(x, HORIZON - h, 1, h + 1, cDark)
    px(x, HORIZON - h, 1, 1, cHi)
  }

  const tx = capeX + 6
  const towerCol = m.night > 0.55 ? '#9ca9c2' : m.dusk > 0.45 ? '#e3c7ab' : '#f5eee2'
  const stripeCol = m.night > 0.55 ? '#75495a' : '#c2544e'
  px(tx, HORIZON - 17, 6, 15, towerCol)
  px(tx + 5, HORIZON - 17, 1, 15, cDark)
  px(tx, HORIZON - 11, 6, 2, stripeCol)
  px(tx, HORIZON - 6, 6, 2, stripeCol)
  px(tx - 1, HORIZON - 19, 8, 2, '#462a1d')
  px(tx, HORIZON - 21, 6, 2, '#b84b49')
  px(tx + 2, HORIZON - 22, 2, 1, '#e08275')

  const beaconRgb = parseHex(lighthouseHex)
  const beaconCss = css(beaconRgb)
  px(tx + 1, HORIZON - 17, 4, 3, beaconCss)
  if (m.night > 0.12 || m.dusk > 0.35) {
    const bcMid = css(mixRgb(beaconRgb, m.sea[1], 0.35))
    const bcFar = css(mixRgb(beaconRgb, m.sea[2], 0.58))
    px(tx + shimmer, HORIZON + 3, 6, 1, beaconCss)
    px(tx - 1 - shimmer, HORIZON + 7, 8, 1, bcMid)
    px(tx + 1 + shimmer, HORIZON + 12, 4, 1, bcFar)
    px(tx + 2, HORIZON + 17, 3, 1, bcFar)
  }

  // 凛冬三联窗底角霜雪边
  if (winter) {
    const frostHi = m.night > 0.55 ? '#c6d8ec' : '#f4f8fc'
    const frostMid = m.night > 0.55 ? '#8ca6c6' : '#cfe2f0'
    for (let x = 0; x < W; x++) {
      if ((x % 4) !== 1) px(x, H - 1, 1, 1, frostHi)
      if ((x % 3) === 0 || x < 8 || x >= W - 8) px(x, H - 2, 1, 1, frostMid)
      if (x < 4 || x >= W - 4) px(x, H - 3, 1, 1, frostHi)
    }
  }

  tex.refresh()
}
