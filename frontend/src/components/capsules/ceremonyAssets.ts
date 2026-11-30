import type { Phase } from '../../game/EventBus'

export const CEREMONY_ASSET_KEYS = [
  'ceremony-roots-mid',
  'ceremony-soil-front',
  'box-fresh-closed',
  'box-settled-closed',
  'box-weathered-closed',
  'box-aged-closed',
  'box-fresh-open',
  'box-settled-open',
  'box-weathered-open',
  'box-aged-open',
  'prop-letter',
  'prop-photo',
  'prop-padlock',
  'marker-soil',
  'marker-pebble',
  'marker-clover',
] as const

export type CeremonyAssetKey = (typeof CEREMONY_ASSET_KEYS)[number]

/** 主题皮肤路径前缀（后续接入全岛季节/节日换肤系统时，可直接覆写此解析器）。 */
const DEFAULT_BASE_URL = '/art-v2/ceremony'

const PHASE_LAYER_TINTS: Record<Phase, string | null> = {
  dawn: 'rgba(244, 194, 144, 0.12)',
  day: null,
  dusk: 'rgba(218, 126, 76, 0.15)',
  night: 'rgba(26, 40, 78, 0.30)',
}

const imageCache = new Map<CeremonyAssetKey, HTMLImageElement>()
const tintedCache = new Map<string, HTMLCanvasElement>()
let loadPromise: Promise<void> | null = null

export function getCeremonyImage(key: CeremonyAssetKey): HTMLImageElement | null {
  const img = imageCache.get(key)
  if (!img || !img.complete || img.naturalWidth === 0) return null
  return img
}

export function loadCeremonyAssets(baseUrl = DEFAULT_BASE_URL): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve()
  }
  if (loadPromise && baseUrl === DEFAULT_BASE_URL) return loadPromise

  const job = Promise.all(
    CEREMONY_ASSET_KEYS.map(
      (key) =>
        new Promise<void>((resolve) => {
          const existing = imageCache.get(key)
          if (existing && existing.complete && existing.naturalWidth > 0) {
            resolve()
            return
          }
          const img = new Image()
          img.decoding = 'async'
          img.onload = () => {
            imageCache.set(key, img)
            resolve()
          }
          img.onerror = () => resolve()
          img.src = `${baseUrl}/${key}.png`
        }),
    ),
  ).then(() => undefined)

  if (baseUrl === DEFAULT_BASE_URL) loadPromise = job
  return job
}

/** 按当前岛屿昼夜时段为场景中/前景图层叠加温和氛围罩色并缓存。 */
export function getTintedCeremonyLayer(
  key: 'ceremony-roots-mid' | 'ceremony-soil-front',
  phase: Phase,
): CanvasImageSource | null {
  const src = getCeremonyImage(key)
  if (!src) return null
  const tint = PHASE_LAYER_TINTS[phase]
  if (!tint || typeof document === 'undefined') return src

  const cacheKey = `${key}:${phase}`
  const cached = tintedCache.get(cacheKey)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = src.naturalWidth
  canvas.height = src.naturalHeight
  const g = canvas.getContext('2d')
  if (!g) return src
  g.imageSmoothingEnabled = false
  g.drawImage(src, 0, 0)
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = tint
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.globalCompositeOperation = 'source-over'
  tintedCache.set(cacheKey, canvas)
  return canvas
}

/** 兜底实时昼夜时段（与主岛时钟分段一致，收到 DAY_TICK 后自动同步主岛时钟）。 */
export function fallbackIslandPhase(): Phase {
  const h = new Date().getHours()
  if (h >= 5 && h < 8) return 'dawn'
  if (h >= 8 && h < 17) return 'day'
  if (h >= 17 && h < 20) return 'dusk'
  return 'night'
}
