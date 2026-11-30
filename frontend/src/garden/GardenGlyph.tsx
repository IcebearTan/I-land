import { PixelIcon } from '../components/PixelIcon'

export type GardenGlyphName =
  | 'flower'
  | 'water'
  | 'gift'
  | 'sprout'
  | 'note'
  | 'trash'
  | 'send'
  | 'spark'
  | 'back'
  | 'close'
  | 'book'

/** 统一收口至全岛 16×16 PixelIcon 像素图标集，消除重复 SVG 绘制。 */
export function GardenGlyph({ name, size = 16 }: { name: GardenGlyphName; size?: number }) {
  return <PixelIcon name={name} size={size} />
}
