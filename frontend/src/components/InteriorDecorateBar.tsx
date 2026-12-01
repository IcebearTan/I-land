import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { DECOR_CATALOG, type DecorId, type HomePlacement } from '../interior/decorCatalog'
import { eventBus, type DecorateModeState } from '../game/EventBus'
import { PixelIcon } from './PixelIcon'
import './panels/warehouse.css'

/** 客厅 8px 自由摆放模式悬浮底栏：从仓库选件、翻转、收回、取消与保存并实时同步。 */
export function InteriorDecorateBar() {
  const [state, setState] = useState<DecorateModeState | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onState = (next: DecorateModeState) => {
      setState(next.active ? next : null)
      if (!next.active) setError(null)
    }
    eventBus.on('INTERIOR_DECORATE_STATE', onState)
    return () => {
      eventBus.off('INTERIOR_DECORATE_STATE', onState)
    }
  }, [])

  if (!state || !state.active) return null

  const usedById: Record<string, number> = {}
  for (const item of state.draft) {
    usedById[item.item_id] = (usedById[item.item_id] ?? 0) + 1
  }

  const ownedSpecs = DECOR_CATALOG.filter((spec) => (state.inventory[spec.id] ?? 0) > 0)

  async function handleSave() {
    if (!state || saving) return
    setSaving(true)
    setError(null)
    try {
      const res = await api<{ placements: HomePlacement[] }>('/api/warehouse/placements', {
        method: 'PUT',
        body: JSON.stringify({
          placements: state.draft.map((p) => ({
            item_id: p.item_id,
            x: p.x,
            y: p.y,
            flipped: p.flipped,
          })),
        }),
      })
      eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'saved', placements: res.placements })
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存布置失败，请调整位置重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="wood-panel decorate-bar px-font px-pop" aria-label="客厅自由布置栏">
      <div className="decorate-bar-top">
        <span>{state.hint || '点击下方装饰后轻点客厅摆放（8px 像素格对齐）'}</span>
        <div className="decorate-btn-row">
          <button
            type="button"
            className="px-btn"
            disabled={!state.placingItem && state.selectedIdx === null}
            onClick={() => eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'flip' })}
          >
            <span>左右翻转 (F)</span>
          </button>
          <button
            type="button"
            className="px-btn"
            disabled={state.selectedIdx === null}
            onClick={() => eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'remove-selected' })}
          >
            <PixelIcon name="trash" size={16} />
            <span>收回仓库</span>
          </button>
          <button
            type="button"
            className="px-btn"
            disabled={saving}
            onClick={() => eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'cancel' })}
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            className="px-btn px-btn-accent"
            disabled={saving}
            onClick={handleSave}
          >
            <PixelIcon name="check" size={16} />
            <span>{saving ? '保存中…' : '保存布置'}</span>
          </button>
        </div>
      </div>

      {error && <p className="wh-error">{error}</p>}

      <div className="decorate-palette">
        {ownedSpecs.map((spec) => {
          const owned = state.inventory[spec.id] ?? 0
          const avail = Math.max(0, owned - (usedById[spec.id] ?? 0))
          const active = state.placingItem === spec.id
          return (
            <button
              key={spec.id}
              type="button"
              className={`decorate-slot${active ? ' is-active' : ''}`}
              disabled={avail === 0 && !active}
              onClick={() =>
                eventBus.emit('INTERIOR_DECORATE_CMD', {
                  action: 'select-item',
                  itemId: active ? null : (spec.id as DecorId),
                })
              }
            >
              <img src={spec.previewUrl} alt={spec.name} className="wh-sprite-img" width={32} height={32} />
              <span>{spec.name.slice(0, 4)}</span>
              <span className="wh-badge">余 {avail}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
