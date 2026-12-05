import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import {
  DECOR_CATALOG,
  type DecorId,
  type WarehousePayload,
} from '../../interior/decorCatalog'
import { FIXTURE_STYLES, type DecorScene } from '../../interior/fixtureCatalog'
import { eventBus, type SceneId } from '../../game/EventBus'
import { getActiveSeason } from '../../visual/season'
import { PixelIcon } from '../PixelIcon'
import { KeepsakesTab } from './KeepsakesTab'
import './warehouse.css'

/** 阶段 3B 双人共享仓库面板：圣诞装饰仓 + 岛屿纪念馆，支持在客厅一键进入 8px 自由摆放模式。 */
export function WarehousePanel({ currentScene }: { currentScene: SceneId }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'decor' | 'keepsakes'>('decor')
  const [data, setData] = useState<WarehousePayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api<WarehousePayload>('/api/warehouse')
      setData(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : '共享仓库读取失败，稍后再试')
    } finally {
      setLoading(false)
    }
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    setError(null)
    eventBus.emit('PANEL_CLOSED', { panel: 'warehouse' })
  }, [])

  useEffect(() => {
    const onOpen = (payload: { tab?: 'decor' | 'keepsakes' }) => {
      setTab(payload?.tab ?? 'decor')
      setOpen(true)
      eventBus.emit('PANEL_OPENED', { panel: 'warehouse' })
      void refresh()
    }
    eventBus.on('OPEN_WAREHOUSE', onOpen)
    return () => {
      eventBus.off('OPEN_WAREHOUSE', onOpen)
    }
  }, [refresh])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  function startDecorate(initialItem?: DecorId | null) {
    if (!data) return
    const targetScene: DecorScene = currentScene === 'study' ? 'study' : 'home'
    const otherScene: DecorScene = targetScene === 'study' ? 'home' : 'study'
    const targetPlacements = data.placements_by_scene?.[targetScene] ?? (targetScene === 'home' ? data.placements : [])
    const otherPlacements = data.placements_by_scene?.[otherScene] ?? []
    const otherUsed: Record<string, number> = {}
    for (const p of otherPlacements) {
      otherUsed[p.item_id] = (otherUsed[p.item_id] ?? 0) + 1
    }
    setOpen(false)
    eventBus.emit('PANEL_CLOSED', { panel: 'warehouse' })
    eventBus.emit('INTERIOR_DECORATE_START', {
      scene: targetScene,
      inventory: data.inventory,
      otherUsed,
      placements: targetPlacements,
      fixtures: data.fixtures?.[targetScene],
      initialItem: initialItem ?? null,
    })
  }

  if (!open) return null

  const pendingParcels = data?.parcels.filter((p) => !p.signed_at) ?? []
  const placedById: Record<string, number> = {}
  const allPlacements = [
    ...(data?.placements_by_scene?.home ?? data?.placements ?? []),
    ...(data?.placements_by_scene?.study ?? []),
  ]
  for (const p of allPlacements) {
    placedById[p.item_id] = (placedById[p.item_id] ?? 0) + 1
  }
  const canDecorateHere = currentScene === 'interior' || currentScene === 'study'
  const activeDecorScene: DecorScene = currentScene === 'study' ? 'study' : 'home'
  const totalOwned = Object.values(data?.inventory ?? {}).reduce((a, b) => a + b, 0)

  return (
    <div
      className="modal-mask"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        className="wood-panel modal-panel warehouse-panel px-font px-pop"
        role="dialog"
        aria-modal="true"
        aria-label="双人共享仓库"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wh-head">
          <div className="wh-title-wrap">
            <PixelIcon name="home" size={24} />
            <h2 className="wh-title">双人共享仓库</h2>
          </div>
          <button type="button" className="px-btn wh-close" aria-label="关闭仓库" onClick={close}>
            <PixelIcon name="close" size={16} />
          </button>
        </div>

        <div className="wh-tabs">
          <div className="wh-tab-group" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'decor'}
              className={`wh-tab${tab === 'decor' ? ' is-active' : ''}`}
              onClick={() => setTab('decor')}
            >
              <PixelIcon name="gift" size={16} />
              <span>{getActiveSeason() === 'winter' ? '暖冬装饰仓' : '圣诞装饰仓'} ({totalOwned})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'keepsakes'}
              className={`wh-tab${tab === 'keepsakes' ? ' is-active' : ''}`}
              onClick={() => setTab('keepsakes')}
            >
              <PixelIcon name="sparkles" size={16} />
              <span>岛屿纪念馆</span>
            </button>
          </div>

          {data?.can_send_parcel && (
            <button
              type="button"
              className="px-btn px-btn-accent"
              onClick={() => {
                setOpen(false)
                eventBus.emit('PANEL_CLOSED', { panel: 'warehouse' })
                eventBus.emit('OPEN_PARCEL_SEND', {})
              }}
            >
              <PixelIcon name="send" size={16} />
              <span>{getActiveSeason() === 'winter' ? '打包暖冬快递' : '打包圣诞快递'}</span>
            </button>
          )}
        </div>

        {error && <p className="wh-error">{error}</p>}
        {loading && !data && <p className="wh-desc">正在打开雕花储物箱…</p>}

        {data && pendingParcels.length > 0 && (
          <div className="wh-banner">
            <span>
              小屋门口有 {pendingParcels.length} 份{getActiveSeason() === 'winter' ? '暖冬快递' : '圣诞快递'}等待签收拆箱！
            </span>
            {!data.can_send_parcel && (
              <button
                type="button"
                className="px-btn px-btn-accent"
                onClick={() => {
                  setOpen(false)
                  eventBus.emit('PANEL_CLOSED', { panel: 'warehouse' })
                  eventBus.emit('OPEN_PARCEL_SIGN', { parcelId: pendingParcels[0].id })
                }}
              >
                <PixelIcon name="gift" size={16} />
                <span>去拆快递</span>
              </button>
            )}
          </div>
        )}

        {data && tab === 'decor' && (() => {
          const isSender = data.can_send_parcel
          const visibleDecor = isSender
            ? DECOR_CATALOG
            : DECOR_CATALOG.filter((spec) => (data.inventory[spec.id] ?? 0) > 0)
          const visibleFixtures = isSender
            ? FIXTURE_STYLES
            : FIXTURE_STYLES.filter((st) => (data.inventory[st.item_id] ?? 0) > 0)
          return (
            <>
              <p className="wh-section-title">
                {isSender
                  ? '自由摆件（客厅与阁楼通用 · 桌面小物专配阁楼书桌）'
                  : '已拆封的小屋摆件（客厅与阁楼自由摆放）'}
              </p>
              {visibleDecor.length === 0 ? (
                <div className="ks-empty">
                  仓库里还没有拆封的摆件，拆开门口的小快递后，收到的心意就会收藏在这里哦。
                </div>
              ) : (
                <div className="wh-decor-grid">
                  {visibleDecor.map((spec) => {
                    const owned = data.inventory[spec.id] ?? 0
                    const placed = placedById[spec.id] ?? 0
                    const avail = Math.max(0, owned - placed)
                    const fitsHere = canDecorateHere && spec.scenes.includes(activeDecorScene)
                    return (
                      <div key={spec.id} className={`wh-decor-card${owned === 0 ? ' is-locked' : ''}`}>
                        <div className="wh-sprite-box">
                          <img src={spec.previewUrl} alt={spec.name} className="wh-sprite-img" />
                        </div>
                        <div className="wh-decor-meta">
                          <div className="wh-decor-name-row">
                            <span>{spec.name}</span>
                            <span className={`wh-badge${owned > 0 ? ' is-owned' : ''}`}>
                              {owned > 0 ? `持有 ${owned} · 已摆 ${placed}` : '等待快递'}
                            </span>
                          </div>
                          <p className="wh-desc">{spec.desc}</p>
                          {fitsHere && avail > 0 && (
                            <div>
                              <button
                                type="button"
                                className="px-btn"
                                onClick={() => startDecorate(spec.id)}
                              >
                                <span>{activeDecorScene === 'study' ? '拿去阁楼摆' : '拿去客厅摆'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {(isSender || visibleFixtures.length > 0) && (
                <>
                  <p className="wh-section-title">
                    {isSender ? '可更换家具与书房装备款式（拆箱永久解锁）' : '已解锁的家具与书房款式'}
                  </p>
                  <div className="wh-decor-grid">
                    {visibleFixtures.map((st) => {
                      const unlocked = (data.inventory[st.item_id] ?? 0) > 0
                      return (
                        <div key={st.item_id} className={`wh-decor-card${unlocked ? '' : ' is-locked'}`}>
                          <div className="wh-sprite-box">
                            <img src={st.previewUrl} alt={st.name} className="wh-sprite-img" />
                          </div>
                          <div className="wh-decor-meta">
                            <div className="wh-decor-name-row">
                              <span>{st.name}</span>
                              <span className={`wh-badge${unlocked ? ' is-owned' : ''}`}>
                                {unlocked ? `已解锁 · ${st.scene === 'study' ? '2F 阁楼' : '1F 客厅'}` : '等待快递'}
                              </span>
                            </div>
                            <p className="wh-desc">{st.desc}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}

              <div className="wh-actions">
                {canDecorateHere ? (
                  <button
                    type="button"
                    className="px-btn px-btn-accent"
                    onClick={() => startDecorate(null)}
                  >
                    <PixelIcon name="sparkles" size={16} />
                    <span>{currentScene === 'study' ? '进入阁楼装修模式' : '进入客厅装修模式'}</span>
                  </button>
                ) : (
                  <span className="wh-desc">走进温馨小屋客厅或二楼阁楼即可自由摆放与更换家具。</span>
                )}
              </div>
            </>
          )
        })()}

        {data && tab === 'keepsakes' && <KeepsakesTab keepsakes={data.keepsakes} />}
      </div>
    </div>
  )
}
