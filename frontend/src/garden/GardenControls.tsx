import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import { IslandControls } from '../components/IslandControls'
import { eventBus } from '../game/EventBus'
import { isWinterSeason } from '../visual/season'
import { GardenAlmanacModal } from './GardenAlmanacModal'
import { GardenBouquetModal } from './GardenBouquetModal'
import { GardenGlyph } from './GardenGlyph'
import { GardenPlotDock } from './GardenPlotDock'
import {
  clearPlot,
  fetchGarden,
  harvestPlot,
  openBouquet,
  plantPlot,
  sendBouquet,
  updatePlotNote,
  updateVase,
  waterPlot,
  type FlowerId,
  type GardenState,
} from './types'
import './garden.css'

export function GardenControls({ transitioning }: { transitioning: boolean }) {
  const [state, setState] = useState<GardenState | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [modal, setModal] = useState<'almanac' | 'bouquets' | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const flash = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const applyState = useCallback((next: GardenState) => {
    setState(next)
    eventBus.emit('GARDEN_STATE_UPDATED', next)
  }, [])

  const reload = useCallback(async () => {
    try {
      const next = await fetchGarden()
      applyState(next)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        eventBus.emit('SESSION_EXPIRED', {})
      } else {
        flash('暂时连不上花圃，请稍后再试')
      }
    }
  }, [applyState, flash])

  useEffect(() => {
    void reload()
    const onSelect = ({ slot }: { slot: number | null }) => setSelectedSlot(slot)
    const onOpenModal = ({ modal: target }: { modal: 'almanac' | 'bouquets' }) => setModal(target)
    const onRequestState = () => {
      void reload()
    }
    eventBus.on('GARDEN_PLOT_SELECTED', onSelect)
    eventBus.on('GARDEN_OPEN_MODAL', onOpenModal)
    eventBus.on('GARDEN_REQUEST_STATE', onRequestState)
    const timer = window.setInterval(() => {
      void reload()
    }, 20_000)
    return () => {
      eventBus.off('GARDEN_PLOT_SELECTED', onSelect)
      eventBus.off('GARDEN_OPEN_MODAL', onOpenModal)
      eventBus.off('GARDEN_REQUEST_STATE', onRequestState)
      eventBus.emit('GARDEN_UI_BUSY', { busy: false })
      window.clearInterval(timer)
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [reload])

  useEffect(() => {
    eventBus.emit('GARDEN_UI_BUSY', { busy: modal !== null })
  }, [modal])

  function handleDeselect() {
    setSelectedSlot(null)
    eventBus.emit('GARDEN_SELECT_SLOT', { slot: null })
  }

  async function runAction(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await fn()
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) eventBus.emit('SESSION_EXPIRED', {})
        else flash(err.message)
      } else {
        flash('操作没有成功，请再试一次')
      }
      void reload()
    } finally {
      setBusy(false)
    }
  }

  const handlePlant = (slot: number, flowerId: FlowerId, note: string) =>
    runAction(async () => {
      const res = await plantPlot(slot, flowerId, note)
      applyState(res.state)
      eventBus.emit('GARDEN_EFFECT', { type: 'plant', slot, flowerId })
      const name = res.state.almanac.find((a) => a.id === flowerId)?.name ?? '花种'
      flash(`种下了${name}，等它慢慢发芽吧`)
    })

  const handleWater = (slot: number) =>
    runAction(async () => {
      const res = await waterPlot(slot)
      applyState(res.state)
      eventBus.emit('GARDEN_EFFECT', { type: 'water', slot, coNurtured: res.triggered_co_nurture })
      flash(
        res.triggered_co_nurture
          ? '触发双人照料！花床亮起星光印记，成长额外加速'
          : isWinterSeason()
            ? '浇过温水啦，细霜化开，花果会长得更快一点'
            : '浇过水啦，泥土润润的，花会开得更早一点',
      )
    })

  const handleSaveNote = (slot: number, note: string) =>
    runAction(async () => {
      const res = await updatePlotNote(slot, note)
      applyState(res.state)
      flash(note.trim() ? '小木牌已插在花床边' : '小木牌已收起来')
    })

  const handleHarvest = (slot: number, sendToPartner: boolean, message: string) =>
    runAction(async () => {
      const res = await harvestPlot(slot, sendToPartner, message)
      applyState(res.state)
      eventBus.emit('GARDEN_EFFECT', { type: 'harvest', slot, flowerId: res.harvested.flower_id })
      const parts = [
        sendToPartner
          ? `采下${res.harvested.flower_name}并放进邮花篮送给对方啦`
          : `采下${res.harvested.flower_name}收进花篮`,
      ]
      if (res.harvested.is_new_discovery) parts.push('点亮新图鉴！')
      else if (res.harvested.is_new_starlight) parts.push('点亮双人星光印记！')
      flash(parts.join(' · '))
    })

  const handleClear = (slot: number) =>
    runAction(async () => {
      const res = await clearPlot(slot)
      applyState(res.state)
      flash('花床已松土清空，可以换种新花')
    })

  const handleOpenBouquet = (id: number) =>
    runAction(async () => {
      const res = await openBouquet(id)
      applyState(res.state)
      flash('拆开了一束新鲜的花')
    })

  const handleSendFromBasket = async (flowerId: FlowerId, message: string): Promise<boolean> => {
    let ok = false
    await runAction(async () => {
      const res = await sendBouquet(flowerId, message)
      applyState(res.state)
      ok = true
      flash('花束已放进邮花篮，等对方下次来拆封')
    })
    return ok
  }

  const handlePlaceVase = (flowerId: FlowerId | '', coNurtured: boolean) =>
    runAction(async () => {
      const res = await updateVase(flowerId, coNurtured)
      applyState(res.state)
      flash(flowerId ? '已把花插进园艺台的陶土花瓶里' : '已撤下花瓶里的花')
    })

  const selectedPlot = selectedSlot !== null && state ? state.plots[selectedSlot] ?? null : null
  const stats = state?.stats

  return (
    <div className="garden-ui">
      <div className="garden-top-bar">
        <button
          type="button"
          className="garden-chip-btn"
          disabled={transitioning}
          onClick={() => eventBus.emit('TRAVEL_REQUEST', { from: 'garden', to: 'island' })}
        >
          <GardenGlyph name="back" size={14} />
          回主岛
        </button>

        {stats && (
          <div className="garden-status-pill" aria-live="polite">
            <span>{isWinterSeason() ? '海风冬圃' : '海风花圃'}</span>
            <span>盛开 {stats.blooming_count} · 生长 {stats.growing_count}</span>
          </div>
        )}

        <button
          type="button"
          className="garden-chip-btn"
          disabled={!state}
          onClick={() => setModal('almanac')}
        >
          <GardenGlyph name="book" size={14} />
          图鉴 {stats ? `${stats.discovered_count}/${stats.catalog_total}` : ''}
        </button>

        <button
          type="button"
          className="garden-chip-btn"
          disabled={!state}
          onClick={() => setModal('bouquets')}
        >
          <GardenGlyph name="gift" size={14} />
          邮花篮
          {stats && stats.unopened_bouquets > 0 && (
            <span className="garden-unread-dot" aria-label={`${stats.unopened_bouquets} 束未拆花束`} />
          )}
        </button>
      </div>

      {toast && (
        <div className="garden-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {!selectedPlot && !modal && !transitioning && <IslandControls />}

      <div className="garden-bottom-dock">
        {selectedPlot && state ? (
          <GardenPlotDock
            plot={selectedPlot}
            almanac={state.almanac}
            busy={busy}
            onPlant={handlePlant}
            onWater={handleWater}
            onSaveNote={handleSaveNote}
            onHarvest={handleHarvest}
            onClear={handleClear}
            onDeselect={handleDeselect}
          />
        ) : (
          <div className="garden-hint-plaque">
            WASD / 点空地自由漫步 · 按 E 或点花床、工作台、邮花篮交互
          </div>
        )}
      </div>

      {state && (
        <>
          <GardenAlmanacModal
            open={modal === 'almanac'}
            almanac={state.almanac}
            stats={state.stats}
            vase={state.vase}
            busy={busy}
            onPlaceVase={(fid, co) => void handlePlaceVase(fid, co)}
            onClose={() => setModal(null)}
          />
          <GardenBouquetModal
            open={modal === 'bouquets'}
            actor={state.actor}
            almanac={state.almanac}
            bouquets={state.bouquets}
            vase={state.vase}
            busy={busy}
            onOpenBouquet={(id) => void handleOpenBouquet(id)}
            onSendFromBasket={handleSendFromBasket}
            onPlaceVase={(fid, co) => void handlePlaceVase(fid, co)}
            onClose={() => setModal(null)}
          />
        </>
      )}
    </div>
  )
}
