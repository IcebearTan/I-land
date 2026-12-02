/**
 * 全岛全局季节主题与分层发版开关注册器（阶段 3A / 3G 底座）。
 * 遵循发布端统一大版本控制原则：生产态仅由后端 /api/meta 的 season 与 features 驱动，
 * 不自动按系统日期切换、不暴露杂乱用户开关；本地开发/验收支持 ?season= 覆写。
 *
 * 三波分层发版语义：
 * - default     : 常规春夏海岛
 * - winter      : 第一波（纯初雪冬景 + 新衣橱不含圣诞装 + 实体挂历与圣诞倒计时；无小矮人、无仓库装修）
 * - winter_prep : 第二波（凛冬初雪 + 全岛小矮人圣诞装修队 + 共享仓库/快递/全屋装修 + 解锁圣诞盛装）
 * - christmas   : 第三波（圣诞前夜完工，全岛与子场景圣诞树与彩灯盛装点亮）
 */
import type { OutfitId } from '../characters'

export type SeasonMode = 'default' | 'winter' | 'winter_prep' | 'christmas'

export interface IslandFeatures {
  decorEnabled: boolean
  christmasOutfitEnabled: boolean
  unlockedOutfits: OutfitId[]
}

export interface RawMetaFeatures {
  decor_enabled?: boolean
  christmas_outfit_enabled?: boolean
  unlocked_outfits?: string[]
}

const VALID_SEASONS = new Set<SeasonMode>(['default', 'winter', 'winter_prep', 'christmas'])
const ALL_OUTFITS: OutfitId[] = ['default', 'summer_cat', 'winter', 'christmas']
const WINTER_WAVE1_OUTFITS: OutfitId[] = ['default', 'summer_cat', 'winter']

let activeSeason: SeasonMode = 'default'
let activeFeatures: IslandFeatures = deriveFeaturesForSeason('default')
let hasExplicitServerFeatures = false

const seasonListeners = new Set<(mode: SeasonMode) => void>()
const featureListeners = new Set<(features: IslandFeatures) => void>()

export function normalizeSeason(value: unknown): SeasonMode {
  if (typeof value === 'string') {
    const low = value.trim().toLowerCase() as SeasonMode
    if (VALID_SEASONS.has(low)) return low
  }
  return 'default'
}

function readDevOverride(): SeasonMode | null {
  if (typeof window === 'undefined') return null
  const param = new URLSearchParams(window.location.search).get('season')
  if (!param) return null
  const low = param.trim().toLowerCase() as SeasonMode
  return VALID_SEASONS.has(low) ? low : null
}

function deriveFeaturesForSeason(mode: SeasonMode): IslandFeatures {
  const isWave1PureWinter = mode === 'winter'
  return {
    decorEnabled: !isWave1PureWinter,
    christmasOutfitEnabled: !isWave1PureWinter,
    unlockedOutfits: isWave1PureWinter ? [...WINTER_WAVE1_OUTFITS] : [...ALL_OUTFITS],
  }
}

export function getActiveSeason(): SeasonMode {
  return readDevOverride() ?? activeSeason
}

/** 当前是否处于凛冬雪景大环境（第一波纯冬、第二波筹备期、第三波圣诞盛装共用冬日雪岛底座）。 */
export function isWinterSeason(mode: SeasonMode = getActiveSeason()): boolean {
  return mode === 'winter' || mode === 'winter_prep' || mode === 'christmas'
}

export function getIslandFeatures(): IslandFeatures {
  const devOverride = readDevOverride()
  if (devOverride && !hasExplicitServerFeatures) {
    return deriveFeaturesForSeason(devOverride)
  }
  return activeFeatures
}

export function isDecorEnabled(): boolean {
  return getIslandFeatures().decorEnabled
}

export function isChristmasOutfitEnabled(): boolean {
  return getIslandFeatures().christmasOutfitEnabled
}

export function getUnlockedOutfits(): OutfitId[] {
  return getIslandFeatures().unlockedOutfits
}

function notifyFeatures() {
  const snapshot = getIslandFeatures()
  featureListeners.forEach((fn) => fn(snapshot))
}

export function setIslandFeatures(raw?: RawMetaFeatures | null): IslandFeatures {
  const devOverride = readDevOverride()
  if (devOverride) {
    hasExplicitServerFeatures = false
    activeFeatures = deriveFeaturesForSeason(devOverride)
    notifyFeatures()
    return activeFeatures
  }
  const fallback = deriveFeaturesForSeason(activeSeason)
  if (!raw) {
    hasExplicitServerFeatures = false
    activeFeatures = fallback
    notifyFeatures()
    return activeFeatures
  }
  hasExplicitServerFeatures = true
  const decorEnabled = typeof raw.decor_enabled === 'boolean' ? raw.decor_enabled : fallback.decorEnabled
  const christmasOutfitEnabled =
    typeof raw.christmas_outfit_enabled === 'boolean'
      ? raw.christmas_outfit_enabled
      : fallback.christmasOutfitEnabled
  const unlocked = Array.isArray(raw.unlocked_outfits)
    ? raw.unlocked_outfits.filter((o): o is OutfitId => ALL_OUTFITS.includes(o as OutfitId))
    : christmasOutfitEnabled
      ? [...ALL_OUTFITS]
      : [...WINTER_WAVE1_OUTFITS]
  activeFeatures = {
    decorEnabled,
    christmasOutfitEnabled,
    unlockedOutfits: unlocked.length ? unlocked : [...WINTER_WAVE1_OUTFITS],
  }
  notifyFeatures()
  return activeFeatures
}

export function setActiveSeason(value: unknown, rawFeatures?: RawMetaFeatures | null): SeasonMode {
  const next = readDevOverride() ?? normalizeSeason(value)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.season = next
  }
  const changed = next !== activeSeason
  activeSeason = next
  if (rawFeatures !== undefined) {
    setIslandFeatures(rawFeatures)
  } else if (!hasExplicitServerFeatures) {
    activeFeatures = deriveFeaturesForSeason(next)
    notifyFeatures()
  }
  if (changed) {
    seasonListeners.forEach((fn) => fn(next))
  }
  return next
}

export function onSeasonChange(listener: (mode: SeasonMode) => void): () => void {
  seasonListeners.add(listener)
  return () => seasonListeners.delete(listener)
}

export function onFeaturesChange(listener: (features: IslandFeatures) => void): () => void {
  featureListeners.add(listener)
  return () => featureListeners.delete(listener)
}
