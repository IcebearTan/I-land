import type { FlowerId, PlotStage } from '../../garden/types'

/**
 * 阶段 2.5D · 海风花圃 16-bit 静态 PNG / 图集花卉与双帧蝴蝶映射：
 * - Phaser 花圃（24×26）、花瓶插花（18×20）、主岛缩微花（14×16）与 3 色 1:1 双帧蝴蝶共用 GARDEN_FLOWERS_ATLAS；
 * - React 图鉴 / 种子 / 花束弹窗直接引用同一套静态 16-bit PNG，零运行时离屏绘制。
 */
export const FLOWER_IDS: readonly FlowerId[] = [
  'sunflower', 'daisy', 'bluebell', 'tulip', 'rose', 'lavender', 'lily', 'cotton',
]

export const FLOWER_SWATCH: Record<FlowerId, { main: string; light: string; shade: string; center: string }> = {
  sunflower: { main: '#f4bc40', light: '#ffe272', shade: '#d48e22', center: '#562e18' },
  daisy:     { main: '#f6f0e2', light: '#fffdf6', shade: '#d8ccb6', center: '#f2b83e' },
  bluebell:  { main: '#7cb8ec', light: '#b6e0fe', shade: '#568ac4', center: '#fff8d4' },
  tulip:     { main: '#ee7c66', light: '#feb888', shade: '#c64e4a', center: '#ffe29c' },
  rose:      { main: '#f086a0', light: '#fec0d2', shade: '#c65270', center: '#fce4ec' },
  lavender:  { main: '#a688da', light: '#d4c2f8', shade: '#7e62b6', center: '#f2ebff' },
  lily:      { main: '#e8f6fe', light: '#ffffff', shade: '#b0d4e6', center: '#fff6c0' },
  cotton:    { main: '#f6eee4', light: '#fffcf8', shade: '#d6c8b8', center: '#f4bec8' },
}

const FLOWER_ICON_URLS: Record<FlowerId, readonly [string, string]> = {
  sunflower: ['/art-v2/garden/flowers/sunflower.png', '/art-v2/garden/flowers/sunflower-star.png'],
  daisy:     ['/art-v2/garden/flowers/daisy.png',     '/art-v2/garden/flowers/daisy-star.png'],
  bluebell:  ['/art-v2/garden/flowers/bluebell.png',  '/art-v2/garden/flowers/bluebell-star.png'],
  tulip:     ['/art-v2/garden/flowers/tulip.png',     '/art-v2/garden/flowers/tulip-star.png'],
  rose:      ['/art-v2/garden/flowers/rose.png',      '/art-v2/garden/flowers/rose-star.png'],
  lavender:  ['/art-v2/garden/flowers/lavender.png',  '/art-v2/garden/flowers/lavender-star.png'],
  lily:      ['/art-v2/garden/flowers/lily.png',      '/art-v2/garden/flowers/lily-star.png'],
  cotton:    ['/art-v2/garden/flowers/cotton.png',    '/art-v2/garden/flowers/cotton-star.png'],
}

export type ButterflyColor = 'gold' | 'sky' | 'pink'

export function flowerFrameName(id: FlowerId, stage: Exclude<PlotStage, 'empty'>, coNurtured = false): string {
  if (stage === 'seed') return 'fl-seed'
  if (stage === 'sprout') return 'fl-sprout'
  if (stage === 'bud') return `fl-${id}-bud`
  return coNurtured ? `fl-${id}-bloom-star` : `fl-${id}-bloom`
}

export function vaseFlowerFrameName(id: FlowerId, coNurtured = false): string {
  return coNurtured ? `vase-${id}-star` : `vase-${id}`
}

export function miniFlowerFrameName(id: FlowerId, stage: Exclude<PlotStage, 'empty'>, coNurtured = false): string {
  if (stage === 'seed') return 'mini-seed'
  if (stage === 'sprout') return 'mini-sprout'
  if (stage === 'bud') return `mini-${id}-bud`
  return coNurtured ? `mini-${id}-bloom-star` : `mini-${id}-bloom`
}

export function butterflyFrameName(color: ButterflyColor, open: boolean): string {
  return `butterfly-${color}-${open ? 'open' : 'closed'}`
}

/** 供 React 图鉴 / 种子 / 花束弹窗直接复用的 16-bit 静态 PNG 地址（未发现态由 CSS .is-silhouette 渲染剪影）。 */
export function getFlowerIconUrl(id: FlowerId, coNurtured = false): string {
  const pair = FLOWER_ICON_URLS[id]
  return coNurtured ? pair[1] : pair[0]
}
