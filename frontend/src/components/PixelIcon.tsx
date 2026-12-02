export type PixelIconName =
  // Core HUD, navigation & room controls (20 original + menu/check/pin)
  | 'dawn'
  | 'day'
  | 'dusk'
  | 'night'
  | 'calendar'
  | 'sound-on'
  | 'sound-off'
  | 'settings'
  | 'boat'
  | 'back'
  | 'sofa'
  | 'tv'
  | 'next'
  | 'heart'
  | 'clock'
  | 'spark'
  | 'close'
  | 'chat'
  | 'paw'
  | 'book'
  | 'menu'
  | 'check'
  | 'pin'
  // Garden & gifting (unified from GardenGlyph)
  | 'flower'
  | 'water'
  | 'gift'
  | 'sprout'
  | 'note'
  | 'trash'
  | 'send'
  // Holiday calendar stickers (unified from HolidayIcon)
  | 'cake'
  | 'star'
  | 'plane'
  | 'camera'
  | 'home'
  | 'ring'
  | 'coffee'
  | 'music'
  | 'flag'
  | 'leaf'
  | 'letter'
  | 'sparkles'
  | 'christmas-tree'
  | 'holly'
  | 'bell'
  | 'candy-cane'
  // Memory weather pixel badges (6)
  | 'weather-sunny'
  | 'weather-cloudy'
  | 'weather-rain'
  | 'weather-snow'
  | 'weather-wind'
  | 'weather-fog'
  // Memory mood pixel stamps (12)
  | 'mood-love'
  | 'mood-happy'
  | 'mood-laugh'
  | 'mood-touched'
  | 'mood-bittersweet'
  | 'mood-wow'
  | 'mood-sleepy'
  | 'mood-party'
  | 'mood-wave'
  | 'mood-icecream'
  | 'mood-blossom'
  | 'mood-heart'

/** 16x16 hand-plotted pixel icon rendered crisp at integer multiples (16 / 24 / 32px). */
export function PixelIcon({
  name,
  size = 24,
  className = '',
}: {
  name: PixelIconName
  size?: number
  className?: string
}) {
  return (
    <img
      src={`/art-v2/ui/icons/${name}.png`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`px-icon ${className}`.trim()}
    />
  )
}
