/** 每日记忆卡的领域类型与纯函数（不触碰 React / Phaser）。 */
import type { PixelIconName } from '../components/PixelIcon'

export type PhotoVariant = 'original' | 'display' | 'thumb'
export type WeatherId = 'sunny' | 'cloudy' | 'rain' | 'snow' | 'wind' | 'fog'

export interface MemoryRecord {
  id: number
  date: string
  title: string
  description: string
  mood: string
  weather: { type: WeatherId | ''; note: string }
  location: string
  photos: string[] // 旧数据路径（只读兼容）
  attachments: string[]
  created_by: string
  created_at: string
  version: number
  updated_by: string
  updated_at: string | null
  deleted: boolean
  deleted_by: string
  deleted_at: string | null
  days_left?: number // 仅「最近删除」列表
}

export interface AttachmentInfo {
  id: string
  owner: string
  width: number
  height: number
  size: number
  original_name: string
  urls: Record<PhotoVariant, string>
}

/** 与后端 MAX_MEMORY_PHOTOS 保持一致 */
export const MAX_PHOTOS = 9
export const MAX_DESCRIPTION = 5000

export const WEATHERS: Record<WeatherId, { label: string; icon: string; pixelIcon: PixelIconName }> = {
  sunny: { label: '晴', icon: '☀️', pixelIcon: 'weather-sunny' },
  cloudy: { label: '多云', icon: '⛅', pixelIcon: 'weather-cloudy' },
  rain: { label: '雨', icon: '🌧️', pixelIcon: 'weather-rain' },
  snow: { label: '雪', icon: '❄️', pixelIcon: 'weather-snow' },
  wind: { label: '风', icon: '🍃', pixelIcon: 'weather-wind' },
  fog: { label: '雾', icon: '🌫️', pixelIcon: 'weather-fog' },
}

export const MOODS = ['🥰', '😊', '😆', '🥹', '🥲', '😮', '😴', '🎉', '🌊', '🍦', '🌸', '💛'] as const

export const MOOD_META: Record<string, { label: string; pixelIcon: PixelIconName }> = {
  '🥰': { label: '甜甜心动', pixelIcon: 'mood-love' },
  '😊': { label: '开心暖暖', pixelIcon: 'mood-happy' },
  '😆': { label: '哈哈大笑', pixelIcon: 'mood-laugh' },
  '🥹': { label: '感动闪闪', pixelIcon: 'mood-touched' },
  '🥲': { label: '笑中带泪', pixelIcon: 'mood-bittersweet' },
  '😮': { label: '小小惊喜', pixelIcon: 'mood-wow' },
  '😴': { label: '困困犯懒', pixelIcon: 'mood-sleepy' },
  '🎉': { label: '值得庆祝', pixelIcon: 'mood-party' },
  '🌊': { label: '想去吹海风', pixelIcon: 'mood-wave' },
  '🍦': { label: '来口甜筒', pixelIcon: 'mood-icecream' },
  '🌸': { label: '花开正好', pixelIcon: 'mood-blossom' },
  '💛': { label: '满心喜欢', pixelIcon: 'mood-heart' },
}

export function moodLabel(mood: string): string {
  return MOOD_META[mood]?.label ?? mood
}

export function fileUrl(attachmentId: string, variant: PhotoVariant): string {
  return `/api/files/${attachmentId}/${variant}`
}

/** 编辑器里的一张照片：本地预览 + 上传状态机 */
export interface LocalPhoto {
  key: string
  attachmentId: string | null
  name: string
  previewUrl: string // objectURL 或服务端缩略图
  status: 'uploading' | 'done' | 'error'
  progress: number // 0–1
  error: string
}

export interface MemoryDraft {
  id: number | null
  version: number
  clientId: string // 创建幂等标识：超时重试不重复建卡
  date: string
  title: string
  description: string
  mood: string
  weatherType: WeatherId | ''
  weatherNote: string
  location: string
  photos: LocalPhoto[]
}

/** 界面展示名：未填标题时用日期/摘要替代，不强迫用户取标题。 */
export function memoryTitle(memory: Pick<MemoryRecord, 'title' | 'description'>): string {
  if (memory.title.trim()) return memory.title.trim()
  const summary = memory.description.trim()
  if (summary) return summary.length > 18 ? summary.slice(0, 18) + '…' : summary
  return '这一天的一张照片'
}

/** 后端返回的 UTC 时刻 → 本地「x 月 x 日 HH:MM」 */
export function formatMoment(iso: string | null): string {
  if (!iso) return ''
  const time = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : iso + 'Z')
  if (Number.isNaN(time.getTime())) return ''
  return `${time.getMonth() + 1} 月 ${time.getDate()} 日 ${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`
}
