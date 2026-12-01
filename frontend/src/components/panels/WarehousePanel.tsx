import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import {
  DECOR_CATALOG,
  type DecorId,
  type WarehousePayload,
} from '../../interior/decorCatalog'
import { eventBus, type SceneId } from '../../game/EventBus'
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
    setOpen(false)
    eventBus.emit('PANEL_CLOSED', { panel: 'warehouse' })
    eventBus.emit('INTERIOR_DECORATE_START', {
      inventory: data.inventory,
      placements: data.placements,
      initialItem: initialItem ?? null,
    })
  }

  if (!open) return null

  const pendingParcels = data?.parcels.filter((p) => !p.signed_at) ?? []
  const placedById: Record<string, number> = {}
  for (const p of data?.placements ?? []) {
    placedById[p.item_id] = (placedById[p.item_id] ?? 0) + 1
  }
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
              <span>圣诞装饰仓 ({totalOwned})</span>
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
              <span>打包圣诞快递</span>
            </button>
          )}
        </div>

        {error && <p className="wh-error">{error}</p>}
        {loading && !data && <p className="wh-desc">正在打开雕花储物箱…</p>}

        {data && pendingParcels.length > 0 && (
          <div className="wh-banner">
            <span>
              小屋门口有 {pendingParcels.length} 份圣诞快递等待签收拆箱！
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

        {data && tab === 'decor' && (
          <>
            <div className="wh-decor-grid">
              {DECOR_CATALOG.map((spec) => {
                const owned = data.inventory[spec.id] ?? 0
                const placed = placedById[spec.id] ?? 0
                const avail = Math.max(0, owned - placed)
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
                      {currentScene === 'interior' && avail > 0 && (
                        <div>
                          <button
                            type="button"
                            className="px-btn"
                            onClick={() => startDecorate(spec.id)}
                          >
                            <span>拿去客厅摆</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="wh-actions">
              {currentScene === 'interior' ? (
                <button
                  type="button"
                  className="px-btn px-btn-accent"
                  disabled={totalOwned === 0}
                  onClick={() => startDecorate(null)}
                >
                  <PixelIcon name="sparkles" size={16} />
                  <span>{totalOwned > 0 ? '进入客厅布置模式' : '拆开圣诞快递后即可布置'}</span>
                </button>
              ) : (
                <span className="wh-desc">走进温馨小屋客厅即可自由摆放这些圣诞装饰。</span>
              )}
            </div>
          </>
        )}

        {data && tab === 'keepsakes' && <KeepsakesTab keepsakes={data.keepsakes} />}
      </div>
    </div>
  )
}
