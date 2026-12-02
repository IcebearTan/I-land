import { PixelIcon, type PixelIconName } from '../components/PixelIcon'
import { ICONS, type IconId } from './design'

const HOLIDAY_PIXEL_ICON: Record<IconId, PixelIconName> = {
  heart: 'heart',
  cake: 'cake',
  flower: 'flower',
  star: 'star',
  moon: 'night',
  gift: 'gift',
  plane: 'plane',
  camera: 'camera',
  home: 'home',
  ring: 'ring',
  coffee: 'coffee',
  music: 'music',
  sun: 'day',
  book: 'book',
  sparkles: 'sparkles',
  flag: 'flag',
  leaf: 'leaf',
  letter: 'letter',
  'christmas-tree': 'christmas-tree',
  holly: 'holly',
  bell: 'bell',
  'candy-cane': 'candy-cane',
}

/** 全岛统一 16×16 像素纪念日贴纸图标（取代旧版圆弧矢量线稿）。 */
export function HolidayIcon({ icon, size = 24 }: { icon: string; size?: number }) {
  const key = icon in ICONS ? (icon as IconId) : 'heart'
  return <PixelIcon name={HOLIDAY_PIXEL_ICON[key]} size={size} />
}
