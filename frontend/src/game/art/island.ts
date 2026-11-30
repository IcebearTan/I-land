import Phaser from 'phaser'
import { hash2 } from '../art'
import { makeTexture } from '../pixels'
import { buildIslandSceneryArt } from './scenery'
import { buildAncientTreeArt } from './ancientTreeArt'
import { buildCottageArt } from './cottage'
import { paintIslandTerrain } from './islandTerrain'
import { buildIslandGardenArch, paintIslandZones } from './islandZones'

export const WORLD = { width: 640, height: 480, cx: 320, cy: 236, rx: 252, ry: 167 }
export const HOME = { x: 266, y: 230 }
export const TOWER = { x: 471, y: 253 }
export const DOCK = { left: 302, right: 338, top: 361, bottom: 439 }
export const SPAWN = { x: 320, y: 369 }
export const MAIL = { x: 316, y: 244 }
export const BOTTLE = { x: 432, y: 355 }
export const SEASIDE_ENTRY = { x: 360, y: 376 }
export const SEASIDE_RETURN = { x: 360, y: 338 }
export const GARDEN_ENTRY = { x: 196, y: 280 }
export const GARDEN_RETURN = { x: 214, y: 280 }
export const GARDEN_ARCH = { x: 168, y: 251 }
export const ANCIENT_TREE = { x: 382, y: 182 }
export const ISLAND_GROUND_KEY = 'island-ground-v5'
export const ISLAND_GARDEN_PLOTS: ReadonlyArray<readonly [number, number]> = [
  [148, 265], [168, 265], [188, 265],
  [148, 289], [168, 289], [188, 289],
]
export const ISLAND_WAVE_FRAMES = 6
export type Obstacle = { x: number; y: number; w: number; h: number }

// 原创占位像素资产：所有绘制先落到字符网格，再统一交给 makeTexture。
// 禁止抗锯齿、随机噪点填充和运行中替换纹理对象。
export class PixelArt {
  private rows: string[][]
  private colors: Record<string, string> = {}
  private symbols = new Map<string, string>()
  constructor(readonly width: number, readonly height: number) {
    this.rows = Array.from({ length: height }, () => Array(width).fill('.'))
  }
  rect(x: number, y: number, w: number, h: number, color: string): void {
    let symbol = this.symbols.get(color)
    if (!symbol) {
      symbol = String.fromCharCode(0x100 + this.symbols.size)
      this.symbols.set(color, symbol)
      this.colors[symbol] = color
    }
    for (let py = Math.max(0, Math.floor(y)); py < Math.min(this.height, Math.ceil(y + h)); py++) {
      for (let px = Math.max(0, Math.floor(x)); px < Math.min(this.width, Math.ceil(x + w)); px++) this.rows[py][px] = symbol
    }
  }
  ellipse(x: number, y: number, rx: number, ry: number, color: string): void {
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy / (ry * ry))))
      this.rect(x - half, y + dy, half * 2 + 1, 1, color)
    }
  }
  polygon(points: number[][], color: string): void {
    const minY = Math.min(...points.map(p => p[1]))
    const maxY = Math.max(...points.map(p => p[1]))
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = []
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length]
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i < xs.length - 1; i += 2) this.rect(Math.ceil(xs[i]), y, Math.floor(xs[i + 1]) - Math.ceil(xs[i]) + 1, 1, color)
    }
  }
  texture(scene: Phaser.Scene, key: string): void {
    makeTexture(scene, key, this.rows.map(row => row.join('')), this.colors)
  }
}
const C = {
  ink: '#4a3b55', wood: '#8a5a38', woodDark: '#6e4529', board: '#c79a65', cream: '#fdf6e9',
  sand: '#f0d9a8', grass: '#7cb860', leaf: '#5a944a', leafDark: '#427445', leafShade: '#345b40',
  light: '#b2ce78', sea: '#3f6f9e', shallow: '#7fb6d9', rose: '#e8637c', warm: '#ffd98a',
}

export function coastRadius(angle: number): number {
  return 1 + Math.sin(angle * 3 + .5) * .045 + Math.sin(angle * 7 - .8) * .025 + Math.cos(angle * 11) * .012
}
export function landDistance(x: number, y: number): number {
  const dx = (x - WORLD.cx) / WORLD.rx, dy = (y - WORLD.cy) / WORLD.ry
  return Math.hypot(dx, dy) / coastRadius(Math.atan2(dy, dx))
}
function terrain(scene: Phaser.Scene): void {
  const tex = (
    scene.textures.exists(ISLAND_GROUND_KEY)
      ? scene.textures.get(ISLAND_GROUND_KEY)
      : scene.textures.createCanvas(ISLAND_GROUND_KEY, WORLD.width, WORLD.height)
  ) as Phaser.Textures.CanvasTexture | null
  if (!tex) return
  const ctx = tex.getContext()
  paintIslandTerrain(ctx)
  paintIslandZones(ctx)
  tex.refresh()
}

function shoreWaves(scene: Phaser.Scene): void {
  for (let frame = 0; frame < ISLAND_WAVE_FRAMES; frame++) {
    const key = `island-waves-${frame}`
    const tex = (
      scene.textures.exists(key)
        ? scene.textures.get(key)
        : scene.textures.createCanvas(key, WORLD.width, WORLD.height)
    ) as Phaser.Textures.CanvasTexture | null
    if (!tex) continue
    const ctx = tex.getContext()
    ctx.clearRect(0, 0, WORLD.width, WORLD.height)

    const phi = (frame / ISLAND_WAVE_FRAMES) * Math.PI * 2
    for (let y = 0; y < WORLD.height; y++) {
      const dy = (y - WORLD.cy) / WORLD.ry
      for (let x = 0; x < WORLD.width; x++) {
        const dx = (x - WORLD.cx) / WORLD.rx
        const raw = Math.hypot(dx, dy)
        if (raw < 0.86 || raw > 1.32) continue
        if (x >= DOCK.left - 1 && x <= DOCK.right + 1 && y >= DOCK.top - 1 && y <= DOCK.bottom + 1) continue

        const angle = Math.atan2(dy, dx)
        const d = raw / coastRadius(angle)
        if (d < 0.975 || d > 1.22) continue

        const localPhase = phi - Math.sin(angle * 3 + 0.6) * 0.9 - Math.cos(angle * 5 - 0.3) * 0.35
        const surge = Math.sin(localPhase)
        const crestD = 1.005 - surge * 0.015
        const distCrest = Math.abs(d - crestD)

        if (distCrest < 0.0068) {
          if (surge < -0.22 && hash2(x + frame * 7, y) < 0.38) continue
          ctx.fillStyle = distCrest < 0.0036 ? '#f5eee2' : '#e0f0f2'
          ctx.fillRect(x, y, 1, 1)
          continue
        }
        if (d > crestD && d < crestD + 0.016 && (surge > 0.25 || ((x + y) & 1) === 0)) {
          ctx.fillStyle = '#c8e4ea'
          ctx.fillRect(x, y, 1, 1)
          continue
        }

        const arcMask = Math.sin(angle * 8 + 0.5) + Math.cos(angle * 3) * 0.35
        if (arcMask > -0.15) {
          const cycle = (((frame / ISLAND_WAVE_FRAMES) + Math.sin(angle * 4 + 1.1) * 0.14) % 1 + 1) % 1
          const swellD = 1.145 - cycle * 0.095
          if (cycle > 0.08 && cycle < 0.92 && Math.abs(d - swellD) < 0.0048) {
            ctx.fillStyle = cycle > 0.22 && cycle < 0.78 ? '#d8eef2' : '#9ed0e0'
            ctx.fillRect(x, y, 1, 1)
          }
        }
      }
    }

    // Gentle 1px foam lapping along the submerged wooden dock edges
    const dockShift = Math.round(Math.sin(phi))
    ctx.fillStyle = '#f5eee2'
    for (let y = DOCK.top + 22; y < DOCK.bottom - 2; y += 9) {
      const py = y + (frame % 2)
      ctx.fillRect(DOCK.left - 2, py, 2, 1)
      ctx.fillRect(DOCK.right + 1, py + 2, 2, 1)
    }
    for (let x = DOCK.left + 2; x < DOCK.right - 2; x += 5) {
      ctx.fillRect(x, DOCK.bottom + 2 + (dockShift > 0 ? 0 : 1), 3, 1)
    }
    tex.refresh()
  }
}

function props(scene: Phaser.Scene): void {
  const p = new PixelArt(22, 30)
  p.rect(9, 14, 4, 16, C.wood); p.rect(10, 15, 1, 13, C.board)
  p.rect(2, 5, 18, 13, '#994d56'); p.rect(3, 3, 15, 14, C.rose); p.rect(5, 2, 10, 2, '#f1ad9b')
  p.rect(4, 8, 12, 2, '#a24f59'); p.rect(17, 1, 2, 10, C.wood); p.rect(19, 1, 3, 4, C.warm)
  p.rect(8, 12, 5, 3, C.cream); p.rect(7, 11, 2, 2, C.cream); p.rect(12, 11, 2, 2, C.cream)
  p.texture(scene, 'mailbox-v3')
  const b = new PixelArt(42, 25)
  b.rect(3, 18, 3, 7, C.woodDark); b.rect(35, 18, 3, 7, C.woodDark)
  for (const y of [3, 8, 14]) { b.rect(1, y, 39, 4, C.wood); b.rect(2, y, 37, 2, '#d4ae78') }
  b.rect(3, 2, 2, 14, C.wood); b.rect(35, 2, 2, 14, C.wood)
  b.texture(scene, 'bench-v3')
  const lamp = new PixelArt(14, 40)
  lamp.rect(6, 11, 3, 28, C.woodDark); lamp.rect(6, 13, 1, 24, C.board)
  lamp.rect(3, 4, 9, 11, C.woodDark); lamp.rect(5, 6, 5, 7, C.warm); lamp.rect(7, 6, 1, 7, '#b28558')
  lamp.rect(2, 2, 11, 3, '#66706a'); lamp.rect(5, 0, 5, 2, '#66706a'); lamp.rect(4, 38, 7, 2, C.woodDark)
  lamp.texture(scene, 'lantern-v3')
}

export interface IslandTreeSpec {
  id: string
  x: number
  y: number
  kind: 'oak' | 'olive'
  nearGarden?: boolean
  name: string
}

export const ISLAND_TREES: ReadonlyArray<IslandTreeSpec> = [
  { id: 'nw-olive-1', x: 139, y: 194, kind: 'olive', nearGarden: true, name: '西北坡老橄榄树' },
  { id: 'nw-oak-1', x: 155, y: 151, kind: 'oak', name: '林间橡树' },
  { id: 'nw-oak-2', x: 184, y: 128, kind: 'oak', name: '北坡橡树' },
  { id: 'n-oak-1', x: 224, y: 121, kind: 'oak', name: '屋后橡树' },
  { id: 'n-oak-2', x: 265, y: 106, kind: 'oak', name: '山脊橡树' },
  { id: 'n-olive-1', x: 305, y: 111, kind: 'olive', name: '北坡橄榄树' },
  { id: 'ne-oak-1', x: 346, y: 105, kind: 'oak', name: '高坡橡树' },
  { id: 'ne-oak-2', x: 384, y: 119, kind: 'oak', name: '风口橡树' },
  { id: 'ne-oak-3', x: 446, y: 146, kind: 'oak', name: '东北林橡树' },
  { id: 'w-oak-1', x: 106, y: 229, kind: 'oak', nearGarden: true, name: '西岸橡树' },
  { id: 'w-olive-1', x: 112, y: 263, kind: 'olive', nearGarden: true, name: '花圃旁橄榄树' },
  { id: 'garden-oak-1', x: 172, y: 206, kind: 'oak', nearGarden: true, name: '花棚后橡树' },
  { id: 'e-oak-1', x: 456, y: 204, kind: 'oak', name: '长椅旁橡树' },
  { id: 'e-oak-2', x: 526, y: 256, kind: 'oak', name: '灯塔后海风树' },
  { id: 'e-olive-1', x: 508, y: 204, kind: 'olive', name: '东坡橄榄树' },
  { id: 'sw-oak-1', x: 208, y: 354, kind: 'oak', name: '南岸草坪树' },
  { id: 'sw-oak-2', x: 123, y: 321, kind: 'oak', nearGarden: true, name: '花圃南角树' },
  { id: 'se-oak-1', x: 520, y: 301, kind: 'oak', name: '东岬海风树' },
]

export const TREES: ReadonlyArray<readonly [number, number]> = [
  [ANCIENT_TREE.x, ANCIENT_TREE.y],
  ...ISLAND_TREES.map(t => [t.x, t.y] as const),
]
export const LAMPS = [[343, 354], [307, 269], [443, 281]]
export const OBSTACLES: Obstacle[] = [
  { x: HOME.x - 48, y: HOME.y - 38, w: 96, h: 38 },
  { x: TOWER.x - 15, y: TOWER.y - 25, w: 30, h: 25 },
  { x: MAIL.x - 8, y: MAIL.y - 8, w: 16, h: 8 },
  { x: ANCIENT_TREE.x - 16, y: ANCIENT_TREE.y - 14, w: 32, h: 12 },
  ...ISLAND_TREES.map(t => ({ x: t.x - 5, y: t.y - 5, w: 10, h: 7 })),
]
export function createIslandArt(scene: Phaser.Scene): void {
  terrain(scene); shoreWaves(scene); buildCottageArt(scene); buildIslandSceneryArt(scene); buildAncientTreeArt(scene); buildIslandGardenArch(scene); props(scene)
  // 海边入口独立于漂流瓶：小木牌、青绿坐垫和奶油色贝壳。
  makeTexture(scene, 'seaside-waymark', [
    '..................',
    '.ssssssssssssssss.',
    '.sbbbbbbbbbbbbbbs.',
    '.sbbbbbbbbbbbbbbs.',
    '.sbbbbbbbbbbbbbbs.',
    '.sbbbbbbbbbbbbbbs.',
    '.sbbbbbbbbbbbbbbs.',
    '.sbbbbbbbbbbbbbbs.',
    '.sbbbbbbbbbbbbbbs.',
    '.ssssssssssssssss.',
    '.......wwww.......',
    '.......wbbw.......',
    '.......wbbw.......',
    '.......wbbw.......',
    '.......wbbw.......',
    '.......ssss.......',
  ], { s: '#6e4529', b: '#8a5a38', w: '#c79a65' })
  makeTexture(scene, 'seaside-cushion', [
    '..ssssssssssss..', '.stttttttttttts.', 'stTTTTTTTTTTTTts',
    'stTTttTTTTttTTts', 'stTTTTTTTTTTTTts', '.stttttttttttts.', '..ssssssssssss..',
  ], { s: '#467e79', t: '#62b2a2', T: '#a3d0b9' })
  makeTexture(scene, 'seaside-shell', [
    '..www..', '.wcwcw.', 'wcwcwcw', 'wwcccww', '.wwwww.', '..www..',
  ], { w: '#f5eee2', c: '#d5ac90' })

}
