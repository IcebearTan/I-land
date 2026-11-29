import { GARDEN_BLEED_TOP, GARDEN_BLEED_X } from './gardenArt'
import {
  drawCompanionPebble,
  drawMossWisp,
  drawOrganicStone,
  drawSoftCurbStone,
} from './stonework'

/** 南向入园小径中心线 X（地形与石板共用，确保步石始终自然贴合小径走向）。 */
export function gardenTrailCenterX(wy: number): number {
  return 162 + Math.sin((wy - 192) * 0.036) * 5.5
}

/** 绘制庭院手砌石缘、温润嵌石过渡与自然错落的南向步石小径。 */
export function paintGardenStonework(ctx: CanvasRenderingContext2D): void {
  const ox = GARDEN_BLEED_X
  const oy = GARDEN_BLEED_TOP

  // 1. 庭院外围逐块手砌暖青石矮缘（微差石色 + 柔和倒角 + 出入口自然留白）
  for (let x = 84, idx = 0; x <= 232; x += 12, idx++) {
    drawSoftCurbStone(ctx, x, 77, 10, 4, idx, ox, oy)
    if (x < 142 || x > 172) drawSoftCurbStone(ctx, x, 191, 10, 4, idx + 1, ox, oy)
  }
  for (let y = 85, idx = 0; y <= 181; y += 11, idx++) {
    if (y < 126 || y > 144) {
      drawSoftCurbStone(ctx, 76, y, 4, 9, idx, ox, oy)
      drawSoftCurbStone(ctx, 243, y, 4, 9, idx + 2, ox, oy)
    }
  }

  // 2. 庭院内部与左右侧联的浅嵌温润步石（克制疏朗、贴合碎石地面）
  for (const [sx, sy, shape, pal, flip] of [
    [112, 85, 5, 0, false], [162, 85, 5, 1, true], [212, 85, 5, 2, false],
    [77, 136, 5, 1, false], [244, 136, 5, 0, true],
    [112, 187, 5, 2, true], [212, 187, 5, 1, false],
  ] as const) {
    drawOrganicStone(ctx, sx, sy, shape, pal, sx + sy, 'gravel', flip, ox, oy)
  }
  // 庭院入口门槛拼石（一块宽润主石 + 两侧微石，柔和衔接碎石庭院与南向土径）
  drawOrganicStone(ctx, 162, 192, 0, 0, 11, 'gravel', false, ox, oy)
  drawCompanionPebble(ctx, 149, 192, true, 2, 'gravel', ox, oy)
  drawCompanionPebble(ctx, 172, 193, false, 1, 'gravel', ox, oy)

  // 3. 庭院石缘边角克制的小苔草点缀
  for (const [mx, my, bloom] of [
    [82, 80, false], [238, 80, false], [82, 189, false], [237, 189, true],
    [144, 193, false], [176, 193, true],
  ] as const) {
    drawMossWisp(ctx, mx, my, bloom, ox, oy)
  }

  // 4. 南向入园自然错落步石小径（左右交替落脚、大小石错拼 + 伴生小卵石 + 呼吸留白）
  const trailSteps: readonly {
    y: number
    dx: number
    shape: number
    pal: number
    flip: boolean
    pebble?: readonly [number, number, boolean]
    moss?: readonly [number, number, boolean]
  }[] = [
    { y: 205, dx: -3, shape: 1, pal: 1, flip: false, pebble: [8, 2, true], moss: [-10, 2, false] },
    { y: 219, dx: 4, shape: 3, pal: 0, flip: true, pebble: [-9, -1, false] },
    { y: 234, dx: -2, shape: 0, pal: 2, flip: false, moss: [9, 3, true] },
    { y: 250, dx: 4, shape: 2, pal: 1, flip: false, pebble: [-8, 3, true] },
    { y: 266, dx: -4, shape: 3, pal: 0, flip: false, pebble: [8, -2, false], moss: [-10, -2, false] },
    { y: 284, dx: 2, shape: 1, pal: 2, flip: true, moss: [9, 2, false] },
    { y: 302, dx: -3, shape: 0, pal: 1, flip: true, pebble: [9, 2, false] },
    { y: 320, dx: 4, shape: 4, pal: 0, flip: false, pebble: [-8, 1, true], moss: [8, -2, true] },
    { y: 338, dx: -2, shape: 3, pal: 2, flip: false },
    { y: 356, dx: 3, shape: 2, pal: 1, flip: true, pebble: [-8, 2, false], moss: [-10, 2, false] },
    { y: 375, dx: -3, shape: 1, pal: 0, flip: false, pebble: [8, 1, true] },
    { y: 394, dx: 2, shape: 2, pal: 2, flip: false },
    { y: 416, dx: -3, shape: 4, pal: 1, flip: true, pebble: [7, 2, false] },
    { y: 438, dx: 2, shape: 2, pal: 0, flip: false, moss: [-9, 1, false] },
  ]

  for (let i = 0; i < trailSteps.length; i++) {
    const s = trailSteps[i]
    const cx = Math.round(gardenTrailCenterX(s.y)) + s.dx
    drawOrganicStone(ctx, cx, s.y, s.shape, s.pal, i * 13 + 7, 'dirt', s.flip, ox, oy)
    if (s.pebble) {
      drawCompanionPebble(ctx, cx + s.pebble[0], s.y + s.pebble[1], s.pebble[2], s.pal + 1, 'dirt', ox, oy)
    }
    if (s.moss) {
      drawMossWisp(ctx, cx + s.moss[0], s.y + s.moss[1], s.moss[2], ox, oy)
    }
  }
}
