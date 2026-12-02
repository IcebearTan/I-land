import { useEffect, useState } from 'react'
import { getFlowerIconUrl } from '../game/art/gardenFlowers'
import { getActiveSeason, isWinterSeason } from '../visual/season'
import { GardenGlyph } from './GardenGlyph'
import { formatGardenDuration, type FlowerId, type GardenAlmanacItem, type GardenPlotState } from './types'

const STAGE_LABEL: Record<GardenPlotState['stage'], string> = {
  empty: '空花床',
  seed: '刚播下种子',
  sprout: '冒出嫩芽',
  bud: '含苞待放',
  bloom: '已盛开',
}

interface Props {
  plot: GardenPlotState
  almanac: GardenAlmanacItem[]
  busy: boolean
  onPlant: (slot: number, flowerId: FlowerId, note: string) => Promise<void>
  onWater: (slot: number) => Promise<void>
  onSaveNote: (slot: number, note: string) => Promise<void>
  onHarvest: (slot: number, sendToPartner: boolean, message: string) => Promise<void>
  onClear: (slot: number) => Promise<void>
  onDeselect: () => void
}

export function GardenPlotDock({
  plot,
  almanac,
  busy,
  onPlant,
  onWater,
  onSaveNote,
  onHarvest,
  onClear,
  onDeselect,
}: Props) {
  const [seedNote, setSeedNote] = useState('')
  const [editingNote, setEditingNote] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [giftMode, setGiftMode] = useState(false)
  const [giftMsg, setGiftMsg] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    setEditingNote(false)
    setNoteDraft(plot.note || '')
    setGiftMode(false)
    setGiftMsg('')
    setConfirmClear(false)
  }, [plot.slot, plot.flower_id, plot.stage, plot.note])

  const activeSeason = getActiveSeason()
  const winter = isWinterSeason(activeSeason)
  const isItemInSeason = (item: GardenAlmanacItem) =>
    item.seasons ? item.seasons.includes(activeSeason) : item.in_season !== false
  const unlockedSeeds = almanac.filter((a) => a.unlocked && isItemInSeason(a))
  const spec = plot.flower_id ? almanac.find((a) => a.id === plot.flower_id) : undefined
  const isOffSeasonPlot = Boolean(plot.off_season || (spec && !isItemInSeason(spec)))

  if (plot.stage === 'empty' || !plot.flower_id) {
    return (
      <section className="garden-plot-card" aria-label={`第 ${plot.slot + 1} 号花床播种`}>
        <div className="garden-plot-head">
          <div className="garden-plot-title">
            <GardenGlyph name="sprout" size={16} />
            <span>第 {plot.slot + 1} 号木花床 · {winter ? '选一颗凛冬当季花果种下' : '选一颗种子种下'}</span>
          </div>
          <button type="button" className="px-slot" aria-label="收起" onClick={onDeselect}>
            <GardenGlyph name="close" size={14} />
          </button>
        </div>

        <div className="garden-seed-strip">
          {unlockedSeeds.map((seed) => (
            <button
              key={seed.id}
              type="button"
              className="garden-seed-btn"
              disabled={busy}
              onClick={() => void onPlant(plot.slot, seed.id, seedNote)}
            >
              <img
                src={getFlowerIconUrl(seed.id, false)}
                alt={seed.name}
                width={26}
                height={28}
                className="garden-pixel-icon"
              />
              <span>
                <span className="garden-seed-name">
                  {seed.name}
                  {seed.edible && <span className="garden-badge garden-badge-crop" style={{ marginLeft: 4 }}>冬果</span>}
                </span>
                <span className="garden-seed-sub">约 {Math.round(seed.grow_seconds / 3600)} 小时</span>
              </span>
            </button>
          ))}
        </div>

        <div className="garden-inline-form">
          <input
            type="text"
            className="px-input"
            maxLength={24}
            placeholder="顺手写一块小木牌留给对方（选填，最多 24 字）"
            value={seedNote}
            onChange={(e) => setSeedNote(e.target.value)}
          />
        </div>
      </section>
    )
  }

  const pct = Math.round(plot.progress * 100)
  return (
    <section className="garden-plot-card" aria-label={`第 ${plot.slot + 1} 号花床详情`}>
      <div className="garden-plot-head">
        <div className="garden-plot-title">
          <img
            src={getFlowerIconUrl(plot.flower_id, plot.co_nurtured)}
            alt={spec?.name ?? plot.flower_id}
            width={28}
            height={30}
            className="garden-pixel-icon"
          />
          <span>{spec?.name ?? plot.flower_id}</span>
          <span className="garden-badge">{STAGE_LABEL[plot.stage]}</span>
          {spec?.edible && <span className="garden-badge garden-badge-crop">冬果食材</span>}
          {isOffSeasonPlot && <span className="garden-badge garden-badge-winter">跨季暖床护养</span>}
          {plot.co_nurtured && (
            <span className="garden-badge garden-badge-star">
              <GardenGlyph name="spark" size={12} />
              双人星光
            </span>
          )}
        </div>
        <button type="button" className="px-slot" aria-label="收起" onClick={onDeselect}>
          <GardenGlyph name="close" size={14} />
        </button>
      </div>

      <div className="garden-progress-track" aria-hidden="true">
        <div
          className={`garden-progress-fill${plot.co_nurtured ? ' is-star' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="garden-plot-meta">
        {plot.stage === 'bloom'
          ? `由 ${plot.planted_by_display} 播下 · 花已盛开，永不枯萎，随时可以采收或留着欣赏`
          : `进度 ${pct}% · 预计还需 ${formatGardenDuration(plot.remaining_seconds)} · 由 ${plot.planted_by_display} 播下${
              plot.last_watered_by_display ? ` · ${plot.last_watered_by_display} 刚照料过` : ''
            }`}
      </div>

      {plot.note && !editingNote && (
        <div className="garden-plot-meta" style={{ marginTop: 4, color: 'var(--px-ink)' }}>
          木牌：{plot.note}（{plot.note_by_display || '岛民'}）
        </div>
      )}

      {editingNote ? (
        <div className="garden-inline-form">
          <input
            type="text"
            className="px-input"
            maxLength={24}
            placeholder="写一句留在花床边的小木牌（留空可清空）"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void onSaveNote(plot.slot, noteDraft).then(() => setEditingNote(false))
              }
            }}
          />
          <button
            type="button"
            className="garden-chip-btn garden-chip-primary"
            disabled={busy}
            onClick={() => void onSaveNote(plot.slot, noteDraft).then(() => setEditingNote(false))}
          >
            保存木牌
          </button>
          <button type="button" className="garden-chip-btn" onClick={() => setEditingNote(false)}>
            取消
          </button>
        </div>
      ) : giftMode ? (
        <div className="garden-inline-form">
          <input
            type="text"
            className="px-input"
            maxLength={80}
            placeholder="写一句附在花束卡片上的话（可留空）"
            value={giftMsg}
            onChange={(e) => setGiftMsg(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void onHarvest(plot.slot, true, giftMsg)
            }}
          />
          <button
            type="button"
            className="garden-chip-btn garden-chip-primary"
            disabled={busy}
            onClick={() => void onHarvest(plot.slot, true, giftMsg)}
          >
            采收并送出
          </button>
          <button type="button" className="garden-chip-btn" onClick={() => setGiftMode(false)}>
            取消
          </button>
        </div>
      ) : (
        <div className="garden-action-row">
          {plot.stage === 'bloom' ? (
            <>
              <button
                type="button"
                className="garden-chip-btn garden-chip-primary"
                disabled={busy}
                onClick={() => void onHarvest(plot.slot, false, '')}
              >
                <GardenGlyph name="spark" size={14} />
                收进花篮
              </button>
              <button
                type="button"
                className="garden-chip-btn"
                disabled={busy}
                onClick={() => setGiftMode(true)}
              >
                <GardenGlyph name="gift" size={14} />
                直接送给对方
              </button>
            </>
          ) : (
            <button
              type="button"
              className="garden-chip-btn garden-chip-primary"
              disabled={busy || !plot.can_water}
              onClick={() => void onWater(plot.slot)}
            >
              <GardenGlyph name="water" size={14} />
              {plot.can_water
                ? (winter ? '浇温水照料' : '浇水照料')
                : `${formatGardenDuration(plot.next_water_in_seconds)} 后可再浇`}
            </button>
          )}

          <button
            type="button"
            className="garden-chip-btn"
            disabled={busy}
            onClick={() => {
              setNoteDraft(plot.note || '')
              setEditingNote(true)
            }}
          >
            <GardenGlyph name="note" size={14} />
            {plot.note ? '改木牌' : '插木牌'}
          </button>

          {confirmClear ? (
            <>
              <button
                type="button"
                className="garden-chip-btn garden-chip-danger"
                disabled={busy}
                onClick={() => void onClear(plot.slot)}
              >
                确认铲除
              </button>
              <button type="button" className="garden-chip-btn" onClick={() => setConfirmClear(false)}>
                算了
              </button>
            </>
          ) : (
            <button
              type="button"
              className="garden-chip-btn"
              disabled={busy}
              onClick={() => setConfirmClear(true)}
            >
              <GardenGlyph name="trash" size={14} />
              换种
            </button>
          )}
        </div>
      )}
    </section>
  )
}
