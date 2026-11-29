import type Phaser from 'phaser'
import { PixelArt } from './island'

export type TreeOrnamentStyle =
  | 'windchime'
  | 'anniversary'
  | 'spring'
  | 'qixi'
  | 'midautumn'
  | 'christmas'

export const ANCIENT_TRUNK_KEY = 'ancient-oak-trunk-v1'
export const ANCIENT_CANOPY_KEY = 'ancient-oak-canopy-v1'
export const ANCIENT_MAT_KEY = 'ancient-oak-mat-v1'

export function ancientOrnamentKey(style: TreeOrnamentStyle): string {
  return `ancient-ornament-${style}-v1`
}

const WOOD = {
  out: '#4a2b18',
  dark: '#693f24',
  mid: '#945f39',
  lit: '#bf8855',
  hi: '#e2b67b',
}

const LEAF = ['#284b36', '#3a6a41', '#538e49', '#81ba5d', '#b3d678', '#d9ea9d'] as const

function buildAncientTrunk(scene: Phaser.Scene): void {
  const t = new PixelArt(82, 92)

  // Ground underside shadow blending softly into the meadow
  t.ellipse(41, 86, 26, 5, '#355c39')
  t.ellipse(41, 84, 21, 4, '#2d4f32')

  // Sculptural flared oak roots (5 organic toes)
  t.polygon([[18, 86], [28, 76], [35, 74], [32, 86]], WOOD.out)
  t.polygon([[20, 85], [29, 77], [34, 76], [30, 85]], WOOD.mid)
  t.rect(24, 80, 5, 3, WOOD.lit)
  t.rect(25, 80, 2, 1, WOOD.hi)

  t.polygon([[47, 74], [54, 76], [64, 86], [51, 86]], WOOD.out)
  t.polygon([[48, 76], [53, 78], [61, 85], [52, 85]], WOOD.dark)
  t.rect(50, 79, 4, 4, WOOD.mid)

  t.polygon([[29, 88], [34, 78], [40, 78], [38, 88]], WOOD.out)
  t.polygon([[31, 87], [35, 79], [39, 79], [37, 87]], WOOD.mid)
  t.rect(34, 81, 2, 5, WOOD.lit)

  t.polygon([[43, 78], [48, 78], [54, 88], [45, 88]], WOOD.out)
  t.polygon([[44, 79], [48, 79], [52, 87], [46, 87]], WOOD.dark)
  t.rect(45, 81, 2, 4, WOOD.mid)

  // Center robust front root toe
  t.rect(38, 82, 7, 7, WOOD.out)
  t.rect(39, 82, 5, 6, WOOD.mid)
  t.rect(39, 82, 2, 5, WOOD.lit)

  // Upper Y-shaped spreading boughs entering the crown
  t.polygon([[25, 42], [33, 42], [40, 54], [33, 56]], WOOD.out)
  t.polygon([[27, 43], [32, 43], [38, 53], [34, 54]], WOOD.mid)
  t.rect(29, 45, 2, 4, WOOD.lit)

  t.polygon([[49, 42], [57, 42], [49, 56], [42, 54]], WOOD.out)
  t.polygon([[50, 43], [55, 43], [48, 54], [44, 53]], WOOD.dark)
  t.rect(48, 45, 2, 4, WOOD.mid)

  // Main ancient trunk body (wide, warm sunlit left flank, carved bark furrows)
  t.rect(32, 46, 18, 36, WOOD.out)
  t.rect(33, 46, 16, 35, WOOD.mid)
  t.rect(33, 47, 6, 33, WOOD.lit)
  t.rect(34, 49, 2, 26, WOOD.hi)
  t.rect(44, 47, 5, 34, WOOD.dark)
  t.rect(47, 48, 2, 33, WOOD.out)

  // Organic bark grooves & cozy wood knot
  for (const [gx, gy, gh] of [[37, 51, 8], [41, 56, 10], [36, 65, 9], [43, 68, 8], [39, 73, 7]] as const) {
    t.rect(gx, gy, 1, gh, WOOD.dark)
  }
  t.rect(40, 62, 3, 4, WOOD.out)
  t.rect(41, 63, 1, 2, WOOD.dark)
  t.rect(39, 62, 1, 2, WOOD.hi)

  // Soft moss cushions & tucked meadow grass blades around roots
  for (const [mx, my] of [[29, 81], [33, 77], [48, 80], [54, 83]] as const) {
    t.rect(mx, my, 3, 2, LEAF[2])
    t.rect(mx, my, 2, 1, LEAF[4])
  }
  for (const [gx, gy] of [[16, 86], [22, 87], [28, 88], [36, 89], [46, 89], [56, 87], [63, 86]] as const) {
    t.rect(gx, gy, 3, 2, LEAF[1])
    t.rect(gx, gy - 1, 2, 2, LEAF[2])
    t.rect(gx + 1, gy - 2, 1, 2, LEAF[3])
  }
  // Tiny meadow daisies & pebble near root tips
  t.rect(19, 85, 2, 2, '#fdf6e9')
  t.rect(20, 85, 1, 1, '#ffd98a')
  t.rect(60, 85, 2, 2, '#ffe18c')
  t.rect(14, 87, 3, 2, '#d4ccb0')
  t.rect(14, 87, 2, 1, '#efe7cc')

  t.texture(scene, ANCIENT_TRUNK_KEY)
}

function buildAncientCanopy(scene: Phaser.Scene): void {
  const c = new PixelArt(96, 78)
  // Deep shadow outer silhouette (7 organic billowing leaf lobes)
  const lobes: ReadonlyArray<readonly [number, number, number, number]> = [
    [48, 22, 25, 18],
    [25, 36, 19, 17],
    [71, 36, 19, 17],
    [16, 51, 14, 13],
    [80, 51, 14, 13],
    [37, 54, 22, 16],
    [60, 54, 22, 16],
  ]
  for (const [x, y, rx, ry] of lobes) c.ellipse(x, y + 3, rx, ry, LEAF[0])
  for (const [x, y, rx, ry] of lobes) c.ellipse(x, y, rx - 1, ry - 1, LEAF[1])

  // Mid sunlit volume shifted slightly up-left
  const midLobes: ReadonlyArray<readonly [number, number, number, number]> = [
    [45, 18, 21, 14],
    [23, 32, 15, 13],
    [67, 31, 16, 13],
    [15, 47, 10, 9],
    [75, 47, 11, 9],
    [35, 48, 17, 11],
    [57, 48, 16, 10],
  ]
  for (const [x, y, rx, ry] of midLobes) c.ellipse(x, y, rx, ry, LEAF[2])

  // Crisp Stardew leaf cluster highlights
  const clusters: ReadonlyArray<readonly [number, number, number]> = [
    [38, 10, 8], [50, 12, 7], [28, 18, 7], [43, 21, 9], [60, 20, 7],
    [16, 28, 6], [28, 30, 8], [46, 33, 8], [67, 29, 7], [10, 42, 6],
    [24, 43, 7], [39, 44, 8], [55, 43, 7], [71, 41, 6], [30, 53, 6], [49, 54, 6],
  ]
  for (const [x, y, w] of clusters) {
    c.rect(x, y, w, 3, LEAF[3])
    c.rect(x - 1, y + 2, w - 1, 2, LEAF[3])
    c.rect(x + 1, y - 1, Math.max(3, w - 3), 2, LEAF[4])
  }
  for (const [x, y] of [[39, 9], [29, 17], [45, 20], [18, 27], [30, 29], [62, 19], [41, 43]] as const) {
    c.rect(x, y, 3, 1, LEAF[5])
  }
  // Subtle underside leaf pockets so the crown feels deep and airy
  for (const [x, y, w] of [[24, 58, 7], [44, 61, 8], [64, 58, 7]] as const) {
    c.rect(x, y, w, 2, LEAF[0])
  }

  c.texture(scene, ANCIENT_CANOPY_KEY)
}

function buildShadeMat(scene: Phaser.Scene): void {
  const m = new PixelArt(34, 15)
  m.rect(1, 2, 32, 12, '#6a472a')
  m.rect(2, 3, 30, 10, '#dfbe83')
  m.rect(2, 3, 30, 1, '#f4dfb0')
  m.rect(2, 12, 30, 1, '#b88f54')
  // Soft woven reed stripes + sage green border trim
  for (let x = 4; x < 30; x += 4) m.rect(x, 4, 2, 8, '#cfab6c')
  m.rect(2, 4, 2, 8, '#62936b')
  m.rect(30, 4, 2, 8, '#62936b')
  // Little cream cushion tucked on left side of mat
  m.rect(5, 5, 7, 5, '#7c5338')
  m.rect(6, 6, 5, 3, '#fdf4e1')
  m.rect(7, 6, 3, 1, '#fffaf0')
  m.texture(scene, ANCIENT_MAT_KEY)
}

function buildOrnaments(scene: Phaser.Scene): void {
  // 1. 日常：海风风铃（3 串木/贝壳/海蓝玻璃风铃挂在下枝）
  const wc = new PixelArt(96, 82)
  for (const [x, y, bead] of [[22, 57, '#8ad4f5'], [48, 62, '#a3d9c5'], [73, 56, '#ffd98a']] as const) {
    wc.rect(x, y, 1, 5, '#693f24')
    wc.rect(x - 2, y + 4, 5, 2, '#d8aa72')
    wc.rect(x - 1, y + 6, 3, 3, bead)
    wc.rect(x, y + 7, 1, 1, '#fffaf0')
    wc.rect(x, y + 9, 1, 4, '#f5ebd6')
    wc.rect(x - 1, y + 12, 3, 3, '#fdf6e9')
    wc.rect(x, y + 13, 1, 1, '#e8637c')
  }
  wc.texture(scene, ancientOrnamentKey('windchime'))

  // 2. 纪念日：暖色小彩旗 + 柔光小灯串
  const ann = new PixelArt(96, 82)
  const flagCols = ['#e8637c', '#ffd98a', '#fdf6e9', '#7ec8a8']
  for (let i = 0; i < 9; i++) {
    const fx = 16 + i * 8
    const fy = 40 + Math.round(Math.sin((i / 8) * Math.PI) * 9)
    ann.rect(fx - 2, fy - 1, 8, 1, '#7c5338')
    const col = flagCols[i % flagCols.length]
    ann.rect(fx, fy, 4, 2, col)
    ann.rect(fx + 1, fy + 2, 2, 2, col)
    if (i % 2 === 0) ann.rect(fx + 1, fy - 2, 2, 2, '#fff0b3')
  }
  for (const [lx, ly] of [[28, 22], [44, 18], [62, 23], [34, 33], [58, 34], [48, 62]] as const) {
    ann.rect(lx, ly, 3, 3, '#ffd98a')
    ann.rect(lx + 1, ly + 1, 1, 1, '#fffdf0')
  }
  ann.texture(scene, ancientOrnamentKey('anniversary'))

  // 3. 新春：红灯笼 + 祈福红绸
  const sp = new PixelArt(96, 82)
  for (const [x, y] of [[20, 52], [36, 58], [58, 58], [75, 51], [48, 28]] as const) {
    sp.rect(x + 2, y - 3, 1, 3, '#693f24')
    sp.rect(x + 1, y, 3, 1, '#ffd98a')
    sp.rect(x, y + 1, 5, 5, '#c93b42')
    sp.rect(x + 1, y + 2, 3, 3, '#ef6a5b')
    sp.rect(x + 2, y + 3, 1, 1, '#ffe49e')
    sp.rect(x + 1, y + 6, 3, 1, '#ffd98a')
    sp.rect(x + 2, y + 7, 1, 3, '#e04f52')
  }
  for (const [rx, ry] of [[28, 43], [65, 42], [44, 46]] as const) {
    sp.rect(rx, ry, 2, 6, '#d94646')
    sp.rect(rx, ry + 1, 1, 4, '#f58272')
  }
  sp.texture(scene, ancientOrnamentKey('spring'))

  // 4. 七夕：银河星光串灯
  const qx = new PixelArt(96, 82)
  const stars: ReadonlyArray<readonly [number, number, string]> = [
    [22, 34, '#fff4cc'], [32, 24, '#c9b6ff'], [46, 17, '#fff4cc'], [62, 23, '#9dd6ff'],
    [74, 34, '#c9b6ff'], [18, 48, '#9dd6ff'], [34, 42, '#fff4cc'], [49, 36, '#c9b6ff'],
    [65, 43, '#fff4cc'], [78, 49, '#9dd6ff'], [27, 58, '#c9b6ff'], [47, 61, '#fff4cc'], [68, 57, '#c9b6ff'],
  ]
  for (const [sx, sy, col] of stars) {
    qx.rect(sx, sy - 4, 1, 4, '#7d7798')
    qx.rect(sx - 1, sy, 3, 1, col)
    qx.rect(sx, sy - 1, 1, 3, col)
    qx.rect(sx, sy, 1, 1, '#ffffff')
  }
  qx.texture(scene, ancientOrnamentKey('qixi'))

  // 5. 中秋：金桂花簇 + 圆月灯笼
  const ma = new PixelArt(96, 82)
  for (const [gx, gy] of [
    [26, 26], [39, 17], [54, 19], [68, 28], [20, 42], [36, 39], [57, 38], [73, 44], [45, 51],
  ] as const) {
    ma.rect(gx, gy, 2, 2, '#f3bf58')
    ma.rect(gx + 2, gy + 1, 2, 2, '#ffe899')
    ma.rect(gx - 1, gy + 2, 2, 1, '#f3bf58')
  }
  for (const [lx, ly] of [[24, 55], [47, 60], [70, 54]] as const) {
    ma.rect(lx + 2, ly - 3, 1, 3, '#693f24')
    ma.ellipse(lx + 2, ly + 3, 3, 3, '#f0b654')
    ma.ellipse(lx + 2, ly + 3, 2, 2, '#fff5cc')
    ma.rect(lx + 2, ly + 7, 1, 3, '#d98f46')
  }
  ma.texture(scene, ancientOrnamentKey('midautumn'))

  // 6. 冬日圣诞：树冠轻雪 + 暖色小彩灯 + 松果挂饰
  const xm = new PixelArt(96, 82)
  for (const [sx, sy, sw] of [[34, 8, 24], [19, 22, 16], [62, 21, 16], [10, 38, 12], [75, 38, 12]] as const) {
    xm.rect(sx, sy, sw, 3, '#eef6fa')
    xm.rect(sx + 1, sy + 2, sw - 2, 2, '#cfe2ec')
  }
  const bulbs: ReadonlyArray<readonly [number, number, string]> = [
    [28, 32, '#ffd98a'], [42, 26, '#e8637c'], [56, 28, '#9ad0e6'], [68, 34, '#ffd98a'],
    [22, 46, '#e8637c'], [38, 44, '#ffd98a'], [54, 46, '#9ad0e6'], [72, 47, '#e8637c'],
    [32, 57, '#ffd98a'], [49, 60, '#e8637c'], [65, 57, '#ffd98a'],
  ]
  for (const [bx, by, col] of bulbs) {
    xm.rect(bx, by, 3, 3, col)
    xm.rect(bx + 1, by + 1, 1, 1, '#fffdf5')
  }
  xm.texture(scene, ancientOrnamentKey('christmas'))
}

function buildTreeEcoSprites(scene: Phaser.Scene): void {
  const leafOak = new PixelArt(4, 3)
  leafOak.rect(1, 0, 2, 1, '#b3d678')
  leafOak.rect(0, 1, 3, 1, '#7cb860')
  leafOak.rect(1, 2, 2, 1, '#538e49')
  leafOak.texture(scene, 'tree-leaf-oak-v1')

  const leafOlive = new PixelArt(4, 3)
  leafOlive.rect(1, 0, 2, 1, '#e0e397')
  leafOlive.rect(0, 1, 3, 1, '#b5bd63')
  leafOlive.rect(1, 2, 2, 1, '#7f8745')
  leafOlive.texture(scene, 'tree-leaf-olive-v1')

  const petal = new PixelArt(4, 3)
  petal.rect(1, 0, 2, 1, '#ffd9e3')
  petal.rect(0, 1, 3, 1, '#f49cb2')
  petal.rect(1, 2, 2, 1, '#e27b96')
  petal.texture(scene, 'tree-petal-v1')

  const acorn = new PixelArt(6, 6)
  acorn.rect(2, 0, 2, 1, '#5a351d')
  acorn.rect(1, 1, 4, 2, '#6f4224')
  acorn.rect(2, 1, 2, 1, '#9a653c')
  acorn.rect(1, 3, 4, 2, '#c88b4b')
  acorn.rect(2, 3, 1, 1, '#e6b877')
  acorn.rect(2, 5, 2, 1, '#8c5a2c')
  acorn.texture(scene, 'tree-acorn-v1')

  // 2-frame tiny perched/flying sky-blue island bird
  for (let frame = 0; frame < 2; frame++) {
    const b = new PixelArt(8, 6)
    b.rect(2, 2, 4, 3, '#6da8cc')
    b.rect(3, 2, 2, 2, '#9fd0e8')
    b.rect(5, 2, 2, 2, '#6da8cc')
    b.rect(7, 3, 1, 1, '#f3b758') // tiny beak
    b.rect(5, 2, 1, 1, '#2d2438') // tiny eye
    if (frame === 0) {
      b.rect(1, 0, 3, 2, '#4d82a6')
      b.rect(2, 1, 2, 1, '#9fd0e8')
    } else {
      b.rect(1, 3, 3, 2, '#4d82a6')
    }
    b.texture(scene, `tree-bird-${frame}`)
  }
}

export function buildAncientTreeArt(scene: Phaser.Scene): void {
  buildAncientTrunk(scene)
  buildAncientCanopy(scene)
  buildShadeMat(scene)
  buildOrnaments(scene)
  buildTreeEcoSprites(scene)
}
