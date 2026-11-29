import { colorAt, lerpRGB, type RGB } from '../art'
import type { StudyAccount, StudyPhase } from '../../study/types'

/**
 * Fixed 320x304 attic diorama canvas (core framed room 320x224 at y=32..256,
 * with seamless pitched roof timber above and oak floorboards below so desktop
 * viewports fill cleanly without distortion or clipping).
 */
export const STUDY_W = 320
export const STUDY_H = 304
export const STUDY_CORE = { x: 0, y: 32, w: 320, h: 224 } as const
export const STUDY_MOBILE_FOCUS = { cx: 160, cy: 136, w: 232, h: 158 } as const

export const STUDY_ROOM_KEY = 'study-attic-room-v3'
export const STUDY_DYNAMIC_KEY = 'study-attic-dyn-v2'
export const STUDY_CHAIRS_KEY = 'study-attic-chairs-v2'

export const STUDY_LAYOUT = {
  cx: 160,
  floorY: 180,
  wainscotY: 146,
  window: { x: 96, y: 56, w: 128, h: 82 },
  shelf: { x: 16, y: 84, w: 60, h: 98 },
  clock: { cx: 268, cy: 96 },
  sconce: { cx: 268, cy: 132 },
  desk: { x: 76, y: 160, w: 168, topH: 16, legBottom: 196 },
  rug: { x: 56, y: 186, w: 208, h: 58 },
  seats: [124, 196] as readonly [number, number],
  lamps: [92, 228] as readonly [number, number],
  actorY: 192,
  cat: { x: 188, y: 132 },
  vase: { x: 160, y: 156 },
  fairyBulbs: [
    [94, 41], [126, 43], [160, 41], [194, 43], [226, 41],
  ] as ReadonlyArray<readonly [number, number]>,
} as const

/** Unified 16-bit Stardew Carved-Oak & Warm Parchment palette (aligned with home-atlas & cottage-v4). */
export const SP = {
  woodOut: '#462a1d',
  woodDeep: '#5c3824',
  woodDark: '#6e4529',
  woodMid: '#96613b',
  woodLit: '#be8856',
  woodHi: '#ddb17a',
  beamOut: '#392118',
  beamDark: '#513021',
  beamMid: '#73482c',
  beamHi: '#9b6941',
  wallHi: '#f3e5c7',
  wallBase: '#e8d5b3',
  wallShade: '#d4bc94',
  wallDeep: '#b99c74',
  floorLine: '#6b452b',
  floorDark: '#9e6d43',
  floorMid: '#b98555',
  floorLit: '#cc9a67',
  floorHi: '#dbb07d',
  rugOut: '#6e3b35',
  rugRed: '#b95c4b',
  rugRedHi: '#d47964',
  rugTeal: '#487a67',
  rugTealHi: '#639982',
  rugCream: '#f4e6c8',
  rugCreamShade: '#dfd0af',
  curtainDark: '#b9a384',
  curtainMid: '#e6d6b8',
  curtainHi: '#faf1dd',
  curtainTie: '#b95c4b',
  brassDark: '#7a5620',
  brassMid: '#ba8935',
  brassHi: '#f0ca6e',
  emeraldDeep: '#1d4c40',
  emeraldMid: '#2f6e5d',
  emeraldLit: '#4c947f',
  emeraldHi: '#7cc2a8',
  cream: '#fdf6e9',
  warm: '#ffd98a',
  warmHot: '#fff7d6',
  rose: '#e26479',
  roseHi: '#f79aa8',
  leafDark: '#355e3d',
  leafMid: '#548c4a',
  leafLit: '#7cb860',
  ink: '#3b2117',
} as const

export interface StudySeatVisual {
  account: StudyAccount
  present: boolean
  seated?: boolean
  phase: StudyPhase
  goalText: string
}

export interface StudyDynamicParams {
  hour: number
  beat: number
  lighthouseHex: string
  seats: [StudySeatVisual, StudySeatVisual]
  together: boolean
}

export type SkyMood = { sky: RGB; mid: RGB; horizon: RGB; sea: RGB; cloud: RGB; night: number }

const rgb = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
]

export const rgbHex = (c: RGB): string =>
  '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')

export const mixHex = (a: string, b: string, t: number): string =>
  rgbHex(lerpRGB(rgb(a), rgb(b), Math.max(0, Math.min(1, t))))

const NIGHT: SkyMood = {
  sky: rgb('#161630'), mid: rgb('#242d52'), horizon: rgb('#444f78'),
  sea: rgb('#203152'), cloud: rgb('#3b466b'), night: 1,
}
const DAWN: SkyMood = {
  sky: rgb('#626596'), mid: rgb('#d09ca9'), horizon: rgb('#ffcf86'),
  sea: rgb('#517094'), cloud: rgb('#f7d5b5'), night: 0.28,
}
const DAY: SkyMood = {
  sky: rgb('#6eaad4'), mid: rgb('#a9d1e3'), horizon: rgb('#eef0e4'),
  sea: rgb('#3c6f9c'), cloud: rgb('#fbf6ea'), night: 0,
}
const DUSK: SkyMood = {
  sky: rgb('#4d3c6b'), mid: rgb('#c47c87'), horizon: rgb('#f4ae5c'),
  sea: rgb('#595782'), cloud: rgb('#f5be8c'), night: 0.32,
}

const MOODS: Array<[number, SkyMood]> = [
  [0, NIGHT], [5, NIGHT], [6.4, DAWN], [8, DAY],
  [16.2, DAY], [18, DUSK], [20, NIGHT], [24, NIGHT],
]

export function studyMoodAt(hour: number): SkyMood {
  const h = ((hour % 24) + 24) % 24
  const idx = MOODS.findIndex(([at]) => at > h)
  const [ah, a] = MOODS[Math.max(0, idx - 1)]
  const [bh, b] = MOODS[idx < 0 ? MOODS.length - 1 : idx]
  const t = bh === ah ? 0 : (h - ah) / (bh - ah)
  return {
    sky: lerpRGB(a.sky, b.sky, t),
    mid: lerpRGB(a.mid, b.mid, t),
    horizon: lerpRGB(a.horizon, b.horizon, t),
    sea: lerpRGB(a.sea, b.sea, t),
    cloud: lerpRGB(a.cloud, b.cloud, t),
    night: a.night + (b.night - a.night) * t,
  }
}

export function skyColorAt(mood: SkyMood, t: number): string {
  return rgbHex(colorAt([[0, mood.sky], [0.58, mood.mid], [1, mood.horizon]], t))
}

export function studyNightFactor(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  return h < 5 || h >= 20 ? 1 : h < 8 ? 1 - (h - 5) / 3 : h < 17 ? 0 : (h - 17) / 3
}

/** Shared desktop console width calculation kept in sync with study.css clamp(360px, 37vw, 460px). */
export function studyDesktopConsoleWidth(fullW: number): number {
  return Math.min(460, Math.max(360, Math.round(fullW * 0.37)))
}
