import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { eventBus, type TreeOrnamentState } from '../../game/EventBus'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { PixelIcon } from '../PixelIcon'
import './lighthouse.css'

interface OrnamentPreset {
  id: string
  label: string
  color: string
  hint: string
}

const DEFAULT_PRESETS: OrnamentPreset[] = [
  { id: 'auto', label: '随节气与纪念日自动换装', color: '#a8d67a', hint: '平时挂风铃，纪念日与佳节自动换上对应挂饰' },
  { id: 'windchime', label: '日常 · 海风风铃', color: '#b8e0d2', hint: '树枝垂挂清脆木风铃与贝壳，海风拂过轻晃' },
  { id: 'anniversary', label: '纪念日 · 暖灯彩旗', color: '#ffd98a', hint: '树梢拉起小彩旗与柔光暖灯，庆祝我们的日子' },
  { id: 'spring', label: '新春 · 红灯笼祈福带', color: '#e8636c', hint: '暖红纸灯笼与祈福红绸点亮北坡树荫' },
  { id: 'qixi', label: '星夜 · 银河星光串灯', color: '#c9b6ff', hint: '枝桠间垂下星点小串灯，夜晚格外温柔' },
  { id: 'midautumn', label: '金秋 · 桂花圆月灯', color: '#f6c46c', hint: '缀满细碎金桂与圆月纸灯笼的秋夜古树' },
  { id: 'christmas', label: '冬日 · 暖彩灯与薄雪', color: '#9ad0e6', hint: '树冠落一层轻雪，挂起松果与暖色小彩灯' },
]

function formatAgo(iso: string | null): string {
  if (!iso) return '随岛上节气自然换装中'
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`
  const mins = Math.max(0, Math.floor((Date.now() - new Date(utc).getTime()) / 60000))
  if (!Number.isFinite(mins)) return ''
  if (mins < 2) return '刚刚换好'
  if (mins < 60) return `${mins} 分钟前`
  if (mins < 1440) return `${Math.floor(mins / 60)} 小时前`
  return `${Math.floor(mins / 1440)} 天前`
}

export function TreeOrnamentPanel() {
  const [open, setOpen] = useState(false)
  const [ornament, setOrnament] = useState<TreeOrnamentState | null>(null)
  const [presets, setPresets] = useState<OrnamentPreset[]>(DEFAULT_PRESETS)
  const [selected, setSelected] = useState('auto')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const touchedRef = useRef(false)

  function loadOrnament(syncForm: boolean) {
    api<{ ornament: TreeOrnamentState; presets?: OrnamentPreset[] }>('/api/tree/ornament')
      .then((res) => {
        setOrnament(res.ornament)
        if (res.presets?.length) setPresets(res.presets)
        eventBus.emit('TREE_ORNAMENT_UPDATED', res.ornament)
        if (syncForm && !touchedRef.current) {
          setSelected(res.ornament.mode)
        }
      })
      .catch(() => {})
  }

  useEffect(() => {
    loadOrnament(false)
    const onOpen = () => {
      touchedRef.current = false
      setError('')
      setOpen(true)
      eventBus.emit('PANEL_OPENED', { panel: 'tree' })
      loadOrnament(true)
    }
    const onReady = ({ scene }: { scene: string }) => {
      if (scene === 'island') loadOrnament(false)
    }
    eventBus.on('OPEN_TREE_ORNAMENT', onOpen)
    eventBus.on('SCENE_READY', onReady)
    return () => {
      eventBus.off('OPEN_TREE_ORNAMENT', onOpen)
      eventBus.off('SCENE_READY', onReady)
    }
  }, [])

  function close() {
    setOpen(false)
    eventBus.emit('PANEL_CLOSED', { panel: 'tree' })
  }

  const dialog = useDialogFocus(open, close)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const res = await api<{ ok: boolean; ornament: TreeOrnamentState }>('/api/tree/ornament', {
        method: 'PUT',
        body: JSON.stringify({ mode: selected }),
      })
      setOrnament(res.ornament)
      eventBus.emit('TREE_ORNAMENT_UPDATED', res.ornament)
      eventBus.emit('TREE_SFX', { kind: 'chime' })
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : '暂时无法更换古树挂饰')
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  const activePreset = presets.find((p) => p.id === selected) ?? presets[0]

  return (
    <div className="modal-mask" onClick={close}>
      <div
        ref={dialog}
        className="wood-panel modal-panel lighthouse-panel px-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tree-ornament-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="px-ribbon" id="tree-ornament-title">
            <PixelIcon name="spark" size={18} />
            <span>百年古树 · 节日挂饰</span>
          </div>
          <button type="button" className="px-slot" onClick={close} aria-label="关上古树挂饰面板">
            <PixelIcon name="close" size={18} />
          </button>
        </div>

        <div className="lh-current">
          <span
            className="lh-beacon-dot"
            style={{ background: ornament?.color ?? '#b8e0d2' }}
            aria-hidden="true"
          />
          <div className="lh-current-copy">
            <strong>{ornament?.label ?? '日常 · 海风风铃'}</strong>
            <p>{ornament?.reason || '平时挂着清脆海风风铃，纪念日与佳节会自动换上节日装扮。'}</p>
            <span className="lh-meta">
              {ornament?.updated_by_display
                ? `${ornament.updated_by_display} · ${formatAgo(ornament.updated_at)}`
                : '当前为自动换装模式'}
            </span>
          </div>
        </div>

        <form className="lh-form" onSubmit={handleSave}>
          <div className="lh-presets" role="radiogroup" aria-label="选择百年古树挂饰">
            {presets.map((p) => {
              const active = selected === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`lh-preset${active ? ' is-active' : ''}`}
                  onClick={() => {
                    touchedRef.current = true
                    setSelected(p.id)
                  }}
                >
                  <span className="lh-swatch" style={{ background: p.color }} aria-hidden="true" />
                  <span>{p.label}</span>
                </button>
              )
            })}
          </div>

          <p className="lh-meta">{activePreset.hint}</p>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="lh-actions">
            <button type="button" className="px-btn px-btn-sm" onClick={close}>
              先不换
            </button>
            <button type="submit" className="px-btn px-btn-accent px-btn-sm" disabled={saving}>
              {saving ? '挂上中…' : '挂上树梢'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
