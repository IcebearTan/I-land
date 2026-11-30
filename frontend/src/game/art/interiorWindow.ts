import type Phaser from 'phaser'

export const HOME_WINDOW_KEY = 'home-window-live-v1'
const W = 39
const H = 49
const HORIZON = 22

type RGB = readonly [number, number, number]

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const

interface WindowMood {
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

const DAY_MOOD: WindowMood = {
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

const DUSK_MOOD: WindowMood = {
  sky: [[0x57, 0x52, 0x85], [0xa6, 0x65, 0x78], [0xe0, 0x94, 0x6c], [0xf7, 0xca, 0x88]],
  sea: [[0x48, 0x4e, 0x78], [0x6d, 0x5e, 0x82], [0xa8, 0x74, 0x78], [0xd9, 0x9a, 0x72]],
  cloudHi: [0xfd, 0xdc, 0xa8],
  cloudSh: [0xc9, 0x7c, 0x76],
  capeDark: [0x3d, 0x35, 0x50],
  capeHi: [0x69, 0x4e, 0x58],
  glint: [0xff, 0xe2, 0xa4],
  night: 0.2,
  dusk: 1,
}

const NIGHT_MOOD: WindowMood = {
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

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ]
}

function blendMood(a: WindowMood, b: WindowMood, t: number): WindowMood {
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

function windowMoodAt(hour: number): WindowMood {
  const h = ((hour % 24) + 24) % 24
  if (h < 5 || h >= 20.5) return NIGHT_MOOD
  if (h < 6.75) return blendMood(NIGHT_MOOD, DUSK_MOOD, (h - 5) / 1.75)
  if (h < 8.5) return blendMood(DUSK_MOOD, DAY_MOOD, (h - 6.75) / 1.75)
  if (h < 16.5) return DAY_MOOD
  if (h < 18.5) return blendMood(DAY_MOOD, DUSK_MOOD, (h - 16.5) / 2)
  return blendMood(DUSK_MOOD, NIGHT_MOOD, (h - 18.5) / 2)
}

function css(c: RGB): string {
  return `rgb(${c[0]},${c[1]},${c[2]})`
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
 * 16-bit 4×4 Bayer 动态海景窗（39×49，精准贴合 window-frame 横档 y=23..25）：
 * 上半窗呈现 4×4 Bayer 昼/昏/夜天色、浮云或弯月繁星、远岸绿岬与条纹灯塔；
 * 下半窗呈现 4×4 Bayer 海面、日落金道 / 月光银道与轻微波光。
 */
export function paintInteriorWindow(scene: Phaser.Scene, hour: number): void {
  const tex = scene.textures.exists(HOME_WINDOW_KEY)
    ? (scene.textures.get(HOME_WINDOW_KEY) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(HOME_WINDOW_KEY, W, H)!
  const ctx = tex.getContext()
  const m = windowMoodAt(hour)

  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }

  // 4×4 Bayer 天空（y=0..21）
  for (let y = 0; y < HORIZON; y++) {
    const t = y / (HORIZON - 1)
    for (let x = 0; x < W; x++) {
      px(x, y, 1, 1, css(bayerPick(x, y, m.sky, t)))
    }
  }

  // 白昼/黄昏浮云与落日，或夜晚弯月与繁星
  if (m.night > 0.55) {
    const stars: ReadonlyArray<readonly [number, number]> = [
      [5, 4], [15, 3], [13, 12], [4, 15], [23, 5], [27, 3], [33, 6], [25, 11], [34, 14],
    ]
    stars.forEach(([sx, sy], idx) => {
      px(sx, sy, 1, 1, idx % 2 === 0 ? '#fff8df' : '#c4d2ee')
    })
    // 左上窗格弯月（与右上远岸灯塔形成视觉平衡）
    const mx = 10, my = 8
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (dx * dx + dy * dy <= 13 && (dx - 2) * (dx - 2) + (dy + 1) * (dy + 1) > 9) {
          px(mx + dx, my + dy, 1, 1, dx < 0 ? '#fff8df' : '#ebdeb8')
        }
      }
    }
  } else {
    const cHi = css(m.cloudHi), cSh = css(m.cloudSh)
    for (const [cx, cy, cw] of [[4, 6, 12], [22, 9, 11]] as const) {
      px(cx + 3, cy - 2, cw - 6, 2, cHi)
      px(cx + 1, cy, cw - 2, 2, cHi)
      px(cx, cy + 1, cw, 1, cHi)
      px(cx + 1, cy + 2, cw - 2, 1, cSh)
    }
    if (m.dusk > 0.4) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dy * dy <= 10 && HORIZON - 3 + dy < HORIZON) {
            px(10 + dx, HORIZON - 3 + dy, 1, 1, dy < 0 ? '#fff4c4' : '#ffcf7a')
          }
        }
      }
    }
  }

  // 4×4 Bayer 海面（y=22..48，完整落在下半窗格 y=26..48）
  for (let y = HORIZON; y < H; y++) {
    const t = (y - HORIZON) / (H - 1 - HORIZON)
    const seaT = m.dusk > 0.5 ? 1 - 0.75 * t : 0.22 + 0.78 * t
    for (let x = 0; x < W; x++) {
      px(x, y, 1, 1, css(bayerPick(x, y, m.sea, seaT)))
    }
  }

  // 远岸左右绿岬与右岬红白条纹灯塔（紧贴 y=22 海平线，完全不被 y=23..25 横档遮挡）
  const cDark = css(m.capeDark), cHi = css(m.capeHi)
  for (let x = 1; x < 16; x++) {
    const h = 1 + Math.round(Math.sin(((x - 1) / 14) * Math.PI) * 2.4)
    px(x, HORIZON - h, 1, h + 1, cDark)
    px(x, HORIZON - h, 1, 1, cHi)
  }
  for (let x = 23; x < 37; x++) {
    const h = 1 + Math.round(Math.sin(((x - 23) / 13) * Math.PI) * 2.8)
    px(x, HORIZON - h, 1, h + 1, cDark)
    px(x, HORIZON - h, 1, 1, cHi)
  }

  const lx = 29
  const towerCol = m.night > 0.55 ? '#8b99b4' : m.dusk > 0.45 ? '#d6b89c' : '#f2ebdc'
  const stripeCol = m.night > 0.55 ? '#6d4556' : '#c95e54'
  px(lx, HORIZON - 8, 3, 6, towerCol)
  px(lx, HORIZON - 5, 3, 1, stripeCol)
  px(lx, HORIZON - 9, 3, 1, stripeCol)
  if (m.night > 0.35 || m.dusk > 0.45) {
    px(lx + 1, HORIZON - 8, 1, 1, '#ffeb94')
    px(lx, 27, 3, 1, '#ffd98a')
    px(lx - 1, 30, 5, 1, '#e8b66a')
    px(lx + 1, 34, 1, 1, '#d69f5a')
  }

  // 轻微波光 + 落日金道 / 月光银道
  const glintCol = css(m.glint)
  for (const [gx, gy, gw] of [[4, 29, 6], [23, 31, 5], [10, 34, 6], [27, 36, 6], [3, 39, 7], [22, 41, 7], [9, 44, 6], [26, 46, 6]] as const) {
    px(gx, gy, gw, 1, glintCol)
  }
  if (m.night > 0.55) {
    for (const [wy, ww] of [[28, 5], [32, 6], [36, 4], [40, 5], [44, 3]] as const) {
      px(10 - Math.floor(ww / 2), wy, ww, 1, '#eef2ff')
    }
  } else if (m.dusk > 0.45) {
    for (const [wy, ww] of [[28, 7], [31, 8], [35, 6], [39, 5], [43, 4]] as const) {
      px(10 - Math.floor(ww / 2), wy, ww, 1, '#ffdf94')
    }
  }

  tex.refresh()
}
