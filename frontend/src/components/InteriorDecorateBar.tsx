import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { DECOR_CATALOG, type DecorId, type HomePlacement } from '../interior/decorCatalog'
import { FIXTURE_SLOTS, fixtureStylesForSlot } from '../interior/fixtureCatalog'
import { eventBus, type DecorateModeState } from '../game/EventBus'
import { PixelIcon } from './PixelIcon'
import './panels/warehouse.css'

/** 1F 客厅 & 2F 阁楼共用的双轨装修悬浮底栏：自由摆件 8px 摆放 + 大件家具/桌面装备一键换款。 */
export function InteriorDecorateBar() {
  const [state, setState] = useState<DecorateModeState | null>(null)
  const [tab, setTab] = useState<'decor' | 'fixtures'>('decor')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onState = (next: DecorateModeState) => {
      setState(next.active ? next : null)
      if (!next.active) {
        setError(null)
        setTab('decor')
      }
    }
    eventBus.on('INTERIOR_DECORATE_STATE', onState)
    return () => {
      eventBus.off('INTERIOR_DECORATE_STATE', onState)
    }
  }, [])

  if (!state || !state.active) return null

  const scene = state.scene
  const usedById: Record<string, number> = {}
  for (const item of state.draft) {
    usedById[item.item_id] = (usedById[item.item_id] ?? 0) + 1
  }

  const sceneSpecs = DECOR_CATALOG.filter(
    (spec) => spec.scenes.includes(scene) && (state.inventory[spec.id] ?? 0) > 0,
  )
  const sceneSlots = FIXTURE_SLOTS.filter((slot) => slot.scene === scene)
  const roomTitle = scene === 'study' ? '阁楼装修模式' : '客厅装修模式'

  async function handleSave() {
    if (!state || saving) return
    setSaving(true)
    setError(null)
    try {
      const [resP, resF] = await Promise.all([
        api<{ placements: HomePlacement[] }>('/api/warehouse/placements', {
          method: 'PUT',
          body: JSON.stringify({
            scene: state.scene,
            placements: state.draft.map((p) => ({
              item_id: p.item_id,
              x: p.x,
              y: p.y,
              flipped: p.flipped,
            })),
          }),
        }),
        api<{ fixtures: Record<string, string> }>('/api/warehouse/fixtures', {
          method: 'PUT',
          body: JSON.stringify({
            scene: state.scene,
            fixtures: state.fixtures,
          }),
        }),
      ])
      eventBus.emit('INTERIOR_DECORATE_CMD', {
        action: 'saved',
        placements: resP.placements,
        fixtures: resF.fixtures,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存布置失败，请调整位置或款式后重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="wood-panel decorate-bar px-font px-pop" aria-label={roomTitle}>
      <div className="decorate-bar-top">
        <div className="decorate-mode-tabs" role="tablist" aria-label="装修类型">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'decor'}
            className={`wh-tab${tab === 'decor' ? ' is-active' : ''}`}
            onClick={() => setTab('decor')}
          >
            <PixelIcon name="gift" size={16} />
            <span>自由摆件</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'fixtures'}
            className={`wh-tab${tab === 'fixtures' ? ' is-active' : ''}`}
            onClick={() => {
              setTab('fixtures')
              eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'select-item', itemId: null })
            }}
          >
            <PixelIcon name="home" size={16} />
            <span>更换家具</span>
          </button>
        </div>

        <span className="decorate-hint">
          {state.hint || (scene === 'study' ? '点击书桌台面或两侧地板摆放，或切到换家具换款' : '点击客厅地板或后墙摆放，或切到换家具换款')}
        </span>

        <div className="decorate-btn-row">
          {tab === 'decor' && (
            <>
              <button
                type="button"
                className="px-btn"
                disabled={!state.placingItem && state.selectedIdx === null}
                onClick={() => eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'flip' })}
              >
                <span>翻转 (F)</span>
              </button>
              <button
                type="button"
                className="px-btn"
                disabled={state.selectedIdx === null}
                onClick={() => eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'remove-selected' })}
              >
                <PixelIcon name="trash" size={16} />
                <span>收回</span>
              </button>
            </>
          )}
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
            <span>{saving ? '保存中…' : '保存装修'}</span>
          </button>
        </div>
      </div>

      {error && <p className="wh-error">{error}</p>}

      {tab === 'decor' ? (
        <div className="decorate-palette">
          {sceneSpecs.length === 0 ? (
            <span className="wh-desc">
              {scene === 'study'
                ? '仓库里还没有可放进阁楼的摆件，拆开快递或切到「更换家具」试试吧。'
                : '仓库里还没有已拆箱的客厅摆件，先拆开圣诞快递吧。'}
            </span>
          ) : (
            sceneSpecs.map((spec) => {
              const owned = state.inventory[spec.id] ?? 0
              const usedElsewhere = state.otherUsed[spec.id] ?? 0
              const avail = Math.max(0, owned - (usedById[spec.id] ?? 0) - usedElsewhere)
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
                  <span>{spec.name.slice(0, 5)}</span>
                  <span className="wh-badge">余 {avail}</span>
                </button>
              )
            })
          )}
        </div>
      ) : (
        <div className="decorate-fixtures-row">
          {sceneSlots.map((slotDef) => {
            const current = state.fixtures[slotDef.slot] ?? 'classic'
            const extras = fixtureStylesForSlot(scene, slotDef.slot)
            return (
              <div key={slotDef.slot} className="decorate-fixture-group">
                <span className="decorate-fixture-label">{slotDef.name}</span>
                <div className="decorate-fixture-options">
                  <button
                    type="button"
                    className={`decorate-style-chip${current === 'classic' ? ' is-active' : ''}`}
                    onClick={() =>
                      eventBus.emit('INTERIOR_DECORATE_CMD', {
                        action: 'set-fixture',
                        slot: slotDef.slot,
                        styleId: 'classic',
                      })
                    }
                  >
                    {slotDef.classicName}
                  </button>
                  {extras.map((st) => {
                    const unlocked = (state.inventory[st.item_id] ?? 0) > 0
                    const selected = current === st.style_id
                    return (
                      <button
                        key={st.item_id}
                        type="button"
                        className={`decorate-style-chip${selected ? ' is-active' : ''}`}
                        disabled={!unlocked}
                        title={unlocked ? st.desc : '等待小熊寄快递解锁此款式'}
                        onClick={() =>
                          eventBus.emit('INTERIOR_DECORATE_CMD', {
                            action: 'set-fixture',
                            slot: slotDef.slot,
                            styleId: st.style_id,
                          })
                        }
                      >
                        {unlocked ? st.name : `${st.name} (待快递)`}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
