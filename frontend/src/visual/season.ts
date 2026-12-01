/**
 * 全岛全局季节主题注册器（阶段 3A 底座）。
 * 遵循发布端统一大版本控制原则：生产态仅由后端 /api/meta 的 season 驱动，
 * 不自动按系统日期切换、不暴露杂乱用户开关；本地开发/验收支持 ?season= 覆写。
 */
export type SeasonMode = 'default' | 'winter_prep' | 'christmas'

const VALID_SEASONS = new Set<SeasonMode>(['default', 'winter_prep', 'christmas'])

let activeSeason: SeasonMode = 'default'
const listeners = new Set<(mode: SeasonMode) => void>()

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

export function getActiveSeason(): SeasonMode {
  return readDevOverride() ?? activeSeason
}

/** 当前是否处于凛冬雪景大环境（winter_prep 筹备期与 christmas 盛装期共用冬日雪岛底座）。 */
export function isWinterSeason(mode: SeasonMode = getActiveSeason()): boolean {
  return mode === 'winter_prep' || mode === 'christmas'
}

export function setActiveSeason(value: unknown): SeasonMode {
  const next = readDevOverride() ?? normalizeSeason(value)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.season = next
  }
  if (next !== activeSeason) {
    activeSeason = next
    listeners.forEach((fn) => fn(next))
  }
  return next
}

export function onSeasonChange(listener: (mode: SeasonMode) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
