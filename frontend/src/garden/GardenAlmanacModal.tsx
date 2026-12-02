import { useEffect, useState } from 'react'
import { getFlowerIconUrl } from '../game/art/gardenFlowers'
import { getActiveSeason, isWinterSeason } from '../visual/season'
import { GardenGlyph } from './GardenGlyph'
import type { FlowerId, GardenAlmanacItem, GardenStats, GardenVaseState } from './types'

interface Props {
  open: boolean
  almanac: GardenAlmanacItem[]
  stats: GardenStats
  vase: GardenVaseState
  busy: boolean
  onPlaceVase: (flowerId: FlowerId | '', coNurtured: boolean) => void
  onClose: () => void
}

export function GardenAlmanacModal({
  open,
  almanac,
  stats,
  vase,
  busy,
  onPlaceVase,
  onClose,
}: Props) {
  const activeSeason = getActiveSeason()
  const winter = isWinterSeason(activeSeason)
  const [tab, setTab] = useState<'winter' | 'spring'>(winter ? 'winter' : 'spring')

  useEffect(() => {
    if (open) setTab(isWinterSeason(getActiveSeason()) ? 'winter' : 'spring')
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const isVisibleForSeason = (item: GardenAlmanacItem) => {
    if (item.seasons?.includes(activeSeason)) return true
    if (item.discovered || item.my_basket > 0) return true
    if (winter && item.season_group === 'spring') return true
    return false
  }
  const visibleAll = almanac.filter(isVisibleForSeason)
  const winterItems = visibleAll.filter((it) => it.season_group === 'winter' || it.season_group === 'all')
  const springItems = visibleAll.filter((it) => !it.season_group || it.season_group === 'spring' || it.season_group === 'all')
  const hasTabs = winter || winterItems.some((it) => it.season_group === 'winter')
  const displayItems = hasTabs ? (tab === 'winter' ? winterItems : springItems) : visibleAll
  const discoveredTotal = visibleAll.filter((it) => it.discovered).length
  const tabDiscovered = displayItems.filter((it) => it.discovered).length

  return (
    <div className="garden-modal-backdrop" role="dialog" aria-modal="true" aria-label="海风花草图鉴" onClick={onClose}>
      <div className="wood-panel garden-modal" onClick={(e) => e.stopPropagation()}>
        <div className="garden-modal-head">
          <div className="px-ribbon">
            <GardenGlyph name="flower" size={16} />
            <span>海风花草图鉴 · {discoveredTotal}/{visibleAll.length}</span>
          </div>
          <button type="button" className="px-slot" aria-label="关闭图鉴" onClick={onClose}>
            <GardenGlyph name="close" size={16} />
          </button>
        </div>

        <div className="garden-modal-body">
          {hasTabs && (
            <div className="garden-tabs">
              <button
                type="button"
                className={`garden-tab-btn${tab === 'winter' ? ' is-active' : ''}`}
                onClick={() => setTab('winter')}
              >
                凛冬雪季 ({winterItems.filter((it) => it.discovered).length}/{winterItems.length})
              </button>
              <button
                type="button"
                className={`garden-tab-btn${tab === 'spring' ? ' is-active' : ''}`}
                onClick={() => setTab('spring')}
              >
                海风春夏 ({springItems.filter((it) => it.discovered).length}/{springItems.length})
              </button>
            </div>
          )}

          <div className="garden-plot-meta" style={{ marginBottom: 10 }}>
            当前分区 {tabDiscovered}/{displayItems.length} · 累计收获 {stats.total_harvests} 株 · 双人共同照料 {stats.total_co_nurtured} 株
            {(stats.edible_basket_count ?? 0) > 0 ? ` · 果篮食材 ${stats.edible_basket_count} 份` : ''}
          </div>

          <div className="garden-almanac-grid">
            {displayItems.map((item) => {
              const icon = getFlowerIconUrl(item.id, item.discovered && item.starlight_discovered)
              const hours = Math.round(item.grow_seconds / 3600)
              const isInVase = vase.flower_id === item.id
              const inSeason = item.seasons ? item.seasons.includes(activeSeason) : item.in_season !== false
              return (
                <article
                  key={item.id}
                  className={`garden-almanac-card${!item.unlocked ? ' is-locked' : ''}`}
                >
                  <div className="garden-almanac-top">
                    <div className="garden-almanac-art">
                      <img
                        src={icon}
                        alt={item.discovered ? item.name : '未点亮作物'}
                        width={36}
                        height={39}
                        className={`garden-pixel-icon${item.discovered ? '' : ' is-silhouette'}`}
                      />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="garden-plot-title" style={{ fontSize: 14 }}>
                        <span>{item.unlocked || item.discovered ? item.name : '未知品种'}</span>
                      </div>
                      <div className="garden-plot-meta">
                        {item.unlocked ? `自然成熟约 ${hours} 小时` : item.unlock_hint}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                        {item.discovered ? (
                          <span className="garden-badge">已收获 {item.harvest_count} 株</span>
                        ) : (
                          <span className="garden-badge">{item.unlocked ? '已解锁种子' : '尚未解锁'}</span>
                        )}
                        {item.edible && <span className="garden-badge garden-badge-crop">冬果食材</span>}
                        {item.season_group === 'all' && <span className="garden-badge garden-badge-winter">四季常青</span>}
                        {!inSeason && <span className="garden-badge garden-badge-winter">非当季休眠</span>}
                        {item.starlight_discovered && (
                          <span className="garden-badge garden-badge-star">
                            <GardenGlyph name="spark" size={12} />
                            双人星光
                          </span>
                        )}
                        {item.night_glow && <span className="garden-badge">夜光</span>}
                      </div>
                    </div>
                  </div>

                  <div className="garden-plot-meta">
                    {item.discovered ? `${item.edible ? '物语' : '花语'}：${item.meaning}` : '收获第一株成熟花果后将点亮物语与记录'}
                  </div>

                  {item.discovered && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="garden-plot-meta">
                        首采：{item.first_harvested_by_display || '岛民'}
                      </span>
                      <button
                        type="button"
                        className={`garden-chip-btn${isInVase ? ' garden-chip-primary' : ''}`}
                        disabled={busy}
                        onClick={() => onPlaceVase(isInVase ? '' : item.id, item.starlight_discovered)}
                      >
                        {isInVase ? '撤下花瓶' : '插进园艺台花瓶'}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
