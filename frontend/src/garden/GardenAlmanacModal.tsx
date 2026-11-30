import { useEffect } from 'react'
import { getFlowerIconUrl } from '../game/art/gardenFlowers'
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
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="garden-modal-backdrop" role="dialog" aria-modal="true" aria-label="海风花草图鉴" onClick={onClose}>
      <div className="wood-panel garden-modal" onClick={(e) => e.stopPropagation()}>
        <div className="garden-modal-head">
          <div className="px-ribbon">
            <GardenGlyph name="flower" size={16} />
            <span>海风花草图鉴 · {stats.discovered_count}/{stats.catalog_total}</span>
          </div>
          <button type="button" className="px-slot" aria-label="关闭图鉴" onClick={onClose}>
            <GardenGlyph name="close" size={16} />
          </button>
        </div>

        <div className="garden-modal-body">
          <div className="garden-plot-meta" style={{ marginBottom: 10 }}>
            累计收获 {stats.total_harvests} 朵 · 双人共同照料成熟 {stats.total_co_nurtured} 株 · 星光图鉴 {stats.starlight_count}/{stats.catalog_total}
          </div>

          <div className="garden-almanac-grid">
            {almanac.map((item) => {
              const icon = getFlowerIconUrl(item.id, item.discovered && item.starlight_discovered)
              const hours = Math.round(item.grow_seconds / 3600)
              const isInVase = vase.flower_id === item.id
              return (
                <article
                  key={item.id}
                  className={`garden-almanac-card${!item.unlocked ? ' is-locked' : ''}`}
                >
                  <div className="garden-almanac-top">
                    <div className="garden-almanac-art">
                      <img
                        src={icon}
                        alt={item.discovered ? item.name : '未点亮花卉'}
                        width={36}
                        height={39}
                        className={`garden-pixel-icon${item.discovered ? '' : ' is-silhouette'}`}
                      />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="garden-plot-title" style={{ fontSize: 14 }}>
                        <span>{item.unlocked || item.discovered ? item.name : '未知花种'}</span>
                      </div>
                      <div className="garden-plot-meta">
                        {item.unlocked ? `自然成熟约 ${hours} 小时` : item.unlock_hint}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                        {item.discovered ? (
                          <span className="garden-badge">已收获 {item.harvest_count} 朵</span>
                        ) : (
                          <span className="garden-badge">{item.unlocked ? '已解锁种子' : '尚未解锁'}</span>
                        )}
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
                    {item.discovered ? `花语：${item.meaning}` : '收获第一朵盛开的花后将点亮花语与记录'}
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
