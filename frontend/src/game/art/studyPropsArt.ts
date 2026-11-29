import type Phaser from 'phaser'
import { hash2 } from '../art'
import {
  mixHex,
  rgbHex,
  skyColorAt,
  SP,
  STUDY_CHAIRS_KEY,
  STUDY_DYNAMIC_KEY,
  STUDY_H,
  STUDY_LAYOUT,
  STUDY_W,
  studyMoodAt,
  type StudyDynamicParams,
} from './studyLayout'

type RectFn = (x: number, y: number, w: number, h: number, color: string) => void

function drawWindowAndSea(r: RectFn, params: StudyDynamicParams): void {
  const { x: wx, y: wy, w: ww, h: wh } = STUDY_LAYOUT.window
  const m = studyMoodAt(params.hour)
  const horizon = wy + 48

  // Outer frame wall shadow & molded oak casing
  r(wx - 6, wy - 5, ww + 12, wh + 11, SP.wallDeep)
  r(wx - 5, wy - 6, ww + 10, wh + 10, SP.woodOut)
  r(wx - 4, wy - 5, ww + 8, wh + 8, SP.woodMid)
  r(wx - 4, wy - 5, ww + 8, 2, SP.woodHi)
  r(wx - 2, wy - 2, ww + 4, wh + 4, SP.woodDeep)

  // Sky gradient bands
  for (let y = wy; y < horizon; y++) {
    const t = (y - wy) / Math.max(1, horizon - wy)
    r(wx, y, ww, 1, skyColorAt(m, t))
  }

  // Soft pixel clouds (day / dawn / dusk) or twinkling stars & crescent moon (night)
  if (m.night < 0.65) {
    const cloudCol = rgbHex(m.cloud)
    const cloudShade = mixHex(cloudCol, rgbHex(m.mid), 0.35)
    const drift = Math.floor(params.beat / 6) % 24
    const clouds: Array<[number, number, number]> = [
      [wx + 12 + (drift % 14), wy + 12, 22],
      [wx + 62 - (drift % 10), wy + 18, 26],
      [wx + 94 + (drift % 8), wy + 9, 18],
    ]
    for (const [cx, cy, cw] of clouds) {
      r(cx + 3, cy - 2, cw - 6, 2, cloudCol)
      r(cx, cy, cw, 3, cloudCol)
      r(cx + 2, cy + 3, cw - 4, 1, cloudShade)
    }
  }
  if (m.night > 0.3) {
    for (let i = 0; i < 22; i++) {
      const sx = wx + 5 + Math.floor(hash2(i, 41) * (ww - 10))
      const sy = wy + 4 + Math.floor(hash2(i, 73) * Math.max(8, horizon - wy - 10))
      const bright = (i + params.beat) % 4 === 0
      r(sx, sy, 1, 1, bright ? '#fff8df' : '#cbd4ee')
    }
    // Delicate crescent moon in left pane
    const mx = wx + 22
    const my = wy + 13
    r(mx - 2, my - 3, 5, 7, '#fdf6df')
    r(mx - 3, my - 2, 7, 5, '#fdf6df')
    r(mx, my - 3, 4, 6, skyColorAt(m, 0.22))
  }

  // Layered sea surface + gentle horizon sheen + animated wave glints
  const seaHex = rgbHex(m.sea)
  const seaDeep = mixHex(seaHex, '#18243d', 0.28)
  const seaNear = mixHex(seaHex, '#c9dde6', 0.14)
  r(wx, horizon, ww, wh - (horizon - wy), seaHex)
  r(wx, horizon, ww, 3, mixHex(seaHex, rgbHex(m.horizon), 0.38))
  r(wx, horizon + 12, ww, 8, seaDeep)
  r(wx, horizon + 24, ww, wh - (horizon - wy) - 24, seaNear)
  for (let i = 0; i < 11; i++) {
    const wyRow = horizon + 4 + i * 3
    if (wyRow >= wy + wh - 2) break
    const waveX = wx + 6 + ((i * 23 + (params.beat % 4) * 2) % Math.max(18, ww - 22))
    const waveW = 6 + (i % 3) * 4
    r(waveX, wyRow, waveW, 1, mixHex(seaHex, '#fff7e0', m.night > 0.4 ? 0.3 : 0.26))
  }

  // Distant cape & live Lighthouse Signal Tower (synced to /api/lighthouse)
  const capeX = wx + ww - 32
  const capeCol = mixHex(seaHex, '#273248', 0.52)
  const capeHi = mixHex(capeCol, '#5e7366', m.night > 0.5 ? 0.15 : 0.45)
  r(capeX - 8, horizon - 2, 34, 4, capeCol)
  r(capeX - 4, horizon - 4, 24, 2, capeHi)
  // Striped lighthouse shaft + red lantern roof
  const towerCol = mixHex('#f5eee2', capeCol, m.night * 0.46)
  const stripeCol = mixHex('#b8524c', capeCol, m.night * 0.42)
  r(capeX + 6, horizon - 17, 6, 15, towerCol)
  r(capeX + 6, horizon - 11, 6, 2, stripeCol)
  r(capeX + 6, horizon - 6, 6, 2, stripeCol)
  r(capeX + 5, horizon - 19, 8, 2, SP.woodOut)
  r(capeX + 6, horizon - 21, 6, 2, '#b84b49')
  r(capeX + 8, horizon - 22, 2, 1, '#d9766e')

  const beacon = /^#[0-9a-fA-F]{6}$/.test(params.lighthouseHex) ? params.lighthouseHex : '#ffd98a'
  r(capeX + 7, horizon - 17, 4, 3, beacon)
  if (m.night > 0.12) {
    // Soft luminous sea reflection below the lighthouse (smooth circular halo is rendered by StudyLighting)
    const shimmer = params.beat % 2
    r(capeX + 6 + shimmer, horizon + 3, 6, 1, beacon)
    r(capeX + 5 - shimmer, horizon + 7, 8, 1, mixHex(beacon, seaHex, 0.35))
    r(capeX + 7 + shimmer, horizon + 12, 4, 1, mixHex(beacon, seaHex, 0.55))
  }

  // 3-bay oak mullions & transom (matching cottage-v4 2F panoramic attic window!)
  const bay1 = wx + Math.round(ww / 3)
  const bay2 = wx + Math.round((ww * 2) / 3)
  const transomY = wy + 24
  for (const mx of [bay1, bay2]) {
    r(mx - 1, wy, 3, wh, SP.woodOut)
    r(mx, wy, 1, wh, SP.woodLit)
  }
  r(wx, transomY, ww, 3, SP.woodOut)
  r(wx, transomY + 1, ww, 1, SP.woodLit)

  // Brass curtain rod + pleated cream linen curtains tied back at both sides
  r(wx - 10, wy - 9, ww + 20, 3, SP.woodOut)
  r(wx - 9, wy - 8, ww + 18, 1, SP.brassHi)
  r(wx - 12, wy - 9, 3, 3, SP.brassMid)
  r(wx + ww + 9, wy - 9, 3, 3, SP.brassMid)

  const drawCurtain = (leftSide: boolean) => {
    const base = leftSide ? wx - 6 : wx + ww - 10
    for (let dy = 0; dy < wh + 4; dy++) {
      const pinch = Math.max(0, 1 - Math.abs(dy - 54) / 22)
      const wSpan = Math.round(16 - pinch * 6)
      const cx = leftSide ? base : wx + ww + 6 - wSpan
      r(cx, wy - 6 + dy, wSpan, 1, SP.curtainMid)
      r(leftSide ? cx : cx + wSpan - 1, wy - 6 + dy, 1, 1, SP.woodOut)
      r(leftSide ? cx + wSpan - 1 : cx, wy - 6 + dy, 1, 1, SP.curtainDark)
      if (wSpan >= 11) {
        r(cx + 3, wy - 6 + dy, 2, 1, SP.curtainHi)
        r(cx + wSpan - 4, wy - 6 + dy, 1, 1, SP.curtainDark)
      }
    }
    // Terracotta tie-back ribbon
    const ty = wy + 48
    const tx = leftSide ? wx - 6 : wx + ww - 4
    r(tx, ty, 10, 3, SP.woodOut)
    r(tx + 1, ty + 1, 8, 1, SP.curtainTie)
  }
  drawCurtain(true)
  drawCurtain(false)

  // Deep oak windowsill + sculpted corbels
  r(wx - 10, wy + wh + 1, ww + 20, 6, SP.woodOut)
  r(wx - 9, wy + wh + 2, ww + 18, 2, SP.woodHi)
  r(wx - 9, wy + wh + 4, ww + 18, 2, SP.woodMid)
  for (const cx of [wx - 4, wx + ww - 2]) {
    r(cx, wy + wh + 7, 6, 4, SP.woodOut)
    r(cx + 1, wy + wh + 7, 4, 2, SP.woodDark)
  }
}

function drawSleepingCat(r: RectFn, beat: number): void {
  const { x, y } = STUDY_LAYOUT.cat
  const breath = beat % 2
  // Cozy terracotta cushion on the windowsill
  r(x - 3, y + 6, 22, 4, SP.woodOut)
  r(x - 2, y + 7, 20, 2, SP.rugRed)
  r(x, y + 7, 16, 1, SP.rugRedHi)
  // Curled ginger tabby cat with stripes, ears, tucked paws & sleeping face
  r(x + 1, y + breath, 15, 7 - breath, '#964b1e')
  r(x + 2, y + 1 + breath, 13, 5 - breath, '#e38d42')
  r(x + 4, y + 1 + breath, 9, 2, '#f5b56c')
  // Tabby back stripes
  r(x + 6, y + 1 + breath, 1, 3, '#b86228')
  r(x + 9, y + 1 + breath, 1, 3, '#b86228')
  r(x + 12, y + 2 + breath, 1, 2, '#b86228')
  // Round head + pointed ears + closed happy eyes
  r(x - 1, y - 1, 7, 7, '#964b1e')
  r(x, y, 5, 5, '#e38d42')
  r(x + 1, y + 3, 3, 2, '#fae3c6')
  r(x, y - 2, 2, 2, '#b86228')
  r(x + 4, y - 2, 2, 2, '#b86228')
  r(x + 1, y + 2, 1, 1, SP.ink)
  r(x + 3, y + 2, 1, 1, SP.ink)
  // Curled tail tip gently twitching on every 4th beat
  const flick = beat % 4 === 0 ? -1 : 0
  r(x + 15, y + 3 + flick, 4, 3, '#964b1e')
  r(x + 15, y + 4 + flick, 3, 1, '#f5b56c')
}

function drawDeskProps(r: RectFn, params: StudyDynamicParams): void {
  const { desk, seats, lamps, vase } = STUDY_LAYOUT
  const m = studyMoodAt(params.hour)

  // Center glazed ceramic vase (+ blooming rose when studying together)
  r(vase.x - 3, vase.y + 4, 7, 2, SP.woodDark)
  r(vase.x - 3, vase.y - 3, 7, 8, SP.woodOut)
  r(vase.x - 2, vase.y - 2, 5, 6, SP.cream)
  r(vase.x - 2, vase.y - 2, 2, 5, '#ffffff')
  r(vase.x + 1, vase.y, 2, 4, '#dfd0b4')
  r(vase.x - 2, vase.y - 4, 5, 2, SP.woodOut)
  r(vase.x - 1, vase.y - 3, 3, 1, SP.cream)
  if (params.together) {
    r(vase.x, vase.y - 10, 1, 6, SP.leafDark)
    r(vase.x - 2, vase.y - 8, 2, 2, SP.leafMid)
    r(vase.x + 1, vase.y - 7, 2, 1, SP.leafLit)
    r(vase.x - 2, vase.y - 13, 5, 4, SP.woodOut)
    r(vase.x - 2, vase.y - 12, 5, 3, SP.rose)
    r(vase.x - 1, vase.y - 13, 3, 4, SP.rose)
    r(vase.x - 1, vase.y - 12, 2, 2, SP.roseHi)
    r(vase.x, vase.y - 11, 1, 1, SP.warm)
  }

  // Per-seat banker's lamp, open/closed journal, signature mug (+ steam) & empty chair back
  params.seats.forEach((seat, idx) => {
    const sx = seats[idx]
    const lx = lamps[idx]
    const dir = idx === 0 ? -1 : 1
    const focusing = seat.phase === 'focusing' || seat.phase === 'stopwatch'
    const resting = seat.phase === 'resting'
    const lampLit = focusing || (seat.present && m.night > 0.25)

    // Vintage emerald-shade brass banker's lamp
    const ly = desk.y - 9
    r(lx - 4, desk.y + 4, 9, 2, SP.woodDark)
    r(lx - 3, ly + 10, 7, 3, SP.woodOut)
    r(lx - 2, ly + 11, 5, 1, SP.brassHi)
    r(lx - 1, ly + 5, 3, 6, SP.woodOut)
    r(lx, ly + 5, 1, 6, SP.brassMid)
    r(lx - 5, ly + 1, 11, 5, SP.woodOut)
    r(lx - 4, ly + 2, 9, 3, SP.emeraldMid)
    r(lx - 3, ly + 1, 7, 2, SP.emeraldLit)
    r(lx - 2, ly + 1, 4, 1, SP.emeraldHi)
    r(lx - 4, ly + 4, 9, 1, SP.emeraldDeep)
    if (lampLit) {
      r(lx - 3, ly + 5, 7, 1, focusing ? SP.warmHot : SP.warm)
    }

    // Open writing notebook (focusing) or neatly closed hardcover (idle/resting)
    const bx = sx - 9
    const by = desk.y + 1
    if (focusing) {
      r(bx - 1, by, 20, 9, SP.woodOut)
      r(bx, by + 1, 18, 7, '#75412b')
      r(bx + 1, by + 1, 7, 6, SP.cream)
      r(bx + 10, by + 1, 7, 6, '#f2e4c7')
      r(bx + 8, by + 1, 2, 6, '#c4ae8c')
      // Crisp animated ink lines & crimson ribbon bookmark
      const shift = (params.beat + idx) % 2
      r(bx + 2, by + 2 + shift, 5, 1, '#9c8369')
      r(bx + 2, by + 4, 4, 1, '#b59c80')
      r(bx + 11, by + 2, 5, 1, '#9c8369')
      r(bx + 11, by + 4 + (1 - shift), 4, 1, '#b59c80')
      r(bx + 9, by + 7, 1, 3, SP.rugRed)
    } else {
      const cover = idx === 0 ? '#476e8c' : '#b35b6d'
      const coverHi = idx === 0 ? '#6994b3' : '#d67e8e'
      r(bx + 2, by + 1, 14, 8, SP.woodOut)
      r(bx + 3, by + 2, 12, 6, cover)
      r(bx + 3, by + 2, 12, 1, coverHi)
      r(bx + 5, by + 4, 8, 1, SP.cream)
      r(bx + 3, by + 7, 12, 1, '#f0e2c6')
    }

    // Signature tea/coffee cup (left: bear terracotta mug, right: rose porcelain teacup)
    const cx = sx + dir * 16 - 2
    const cy = desk.y + 2
    r(cx, cy + 5, 6, 2, SP.woodDark)
    r(cx, cy, 6, 6, SP.woodOut)
    r(cx + 1, cy + 1, 4, 4, idx === 0 ? '#d99e62' : '#f7dbe0')
    r(cx + 1, cy + 1, 4, 1, '#6e4529')
    r(cx + (idx === 0 ? 5 : -1), cy + 2, 2, 2, idx === 0 ? '#b37b46' : '#e0bbc2')
    if (resting) {
      const f = params.beat % 3
      r(cx + 2 + (f === 1 ? 1 : 0), cy - 3 - f, 1, 2, '#fffaf0')
      r(cx + 3 - (f === 2 ? 1 : 0), cy - 6 - (f % 2), 1, 2, '#e8e0d2')
    }

    // Empty carved wooden chair (visible when seat is unoccupied or actor stood up to roam)
    if (!(seat.seated ?? seat.present)) {
      r(sx - 9, desk.y + 21, 18, 13, SP.woodOut)
      r(sx - 8, desk.y + 22, 16, 4, SP.woodLit)
      r(sx - 8, desk.y + 22, 16, 1, SP.woodHi)
      r(sx - 7, desk.y + 26, 2, 7, SP.woodMid)
      r(sx - 1, desk.y + 26, 2, 7, SP.woodMid)
      r(sx + 5, desk.y + 26, 2, 7, SP.woodMid)
    }
  })
}

function paintChairFronts(scene: Phaser.Scene, params: StudyDynamicParams): void {
  let tex = scene.textures.get(STUDY_CHAIRS_KEY) as Phaser.Textures.CanvasTexture | null
  if (!tex || !scene.textures.exists(STUDY_CHAIRS_KEY)) {
    tex = scene.textures.createCanvas(STUDY_CHAIRS_KEY, STUDY_W, STUDY_H)!
  }
  const ctx = tex.getContext()
  ctx.clearRect(0, 0, STUDY_W, STUDY_H)
  const r: RectFn = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const { desk, seats } = STUDY_LAYOUT
  params.seats.forEach((seat, idx) => {
    if (!(seat.seated ?? seat.present)) return
    const sx = seats[idx]
    const y = desk.y + 24
    // Carved oak backrest wrapping naturally behind seated actor
    r(sx - 9, y, 18, 10, SP.woodOut)
    r(sx - 8, y + 1, 16, 3, SP.woodLit)
    r(sx - 8, y + 1, 16, 1, SP.woodHi)
    r(sx - 7, y + 4, 14, 5, SP.woodDark)
    r(sx - 6, y + 4, 2, 5, SP.woodMid)
    r(sx - 1, y + 4, 2, 5, SP.woodMid)
    r(sx + 4, y + 4, 2, 5, SP.woodMid)
    // Lower chair legs touching the woven rug
    r(sx - 8, y + 10, 3, 5, SP.woodOut)
    r(sx - 7, y + 10, 1, 4, SP.woodMid)
    r(sx + 5, y + 10, 3, 5, SP.woodOut)
    r(sx + 6, y + 10, 1, 4, SP.woodMid)
  })
  tex.refresh()
}

/** Paints dynamic window scenery, curtains, sleeping cat, desk lamps/books/mugs & chair backs. */
export function paintStudyDynamic(scene: Phaser.Scene, params: StudyDynamicParams): void {
  let tex = scene.textures.get(STUDY_DYNAMIC_KEY) as Phaser.Textures.CanvasTexture | null
  if (!tex || !scene.textures.exists(STUDY_DYNAMIC_KEY)) {
    tex = scene.textures.createCanvas(STUDY_DYNAMIC_KEY, STUDY_W, STUDY_H)!
  }
  const ctx = tex.getContext()
  ctx.clearRect(0, 0, STUDY_W, STUDY_H)
  const r: RectFn = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  drawWindowAndSea(r, params)
  if (params.together) drawSleepingCat(r, params.beat)
  drawDeskProps(r, params)
  tex.refresh()

  paintChairFronts(scene, params)
}
