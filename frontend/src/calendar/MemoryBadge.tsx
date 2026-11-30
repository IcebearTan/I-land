import { PixelIcon } from '../components/PixelIcon'
import { MOOD_META, WEATHERS, type WeatherId } from './memories'

/** 兼容历史落库 Emoji 字符串：已知 12 种心情自动映射为 16×16 像素印章，未知自定义文字优雅兜底。 */
export function MemoryMoodIcon({ mood, size = 20 }: { mood: string; size?: number }) {
  const meta = MOOD_META[mood]
  if (meta) return <PixelIcon name={meta.pixelIcon} size={size} />
  return <span aria-hidden="true">{mood}</span>
}

/** 记忆卡 6 种天气统一渲染为 16×16 像素天气章。 */
export function MemoryWeatherIcon({ type, size = 18 }: { type: WeatherId; size?: number }) {
  return <PixelIcon name={WEATHERS[type].pixelIcon} size={size} />
}
