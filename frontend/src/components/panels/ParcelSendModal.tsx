import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import {
  DECOR_CATALOG,
  type ParcelBoxStyle,
} from '../../interior/decorCatalog'
import { FIXTURE_STYLES } from '../../interior/fixtureCatalog'
import { eventBus } from '../../game/EventBus'
import { getActiveSeason } from '../../visual/season'
import { PixelIcon } from '../PixelIcon'
import './warehouse.css'

/** 阶段 3B + 3F 小熊专属手工快递打包台：挑选 1–8 件摆件或家具换款、选礼盒样式、手写贺卡并寄到小屋门口。 */
export function ParcelSendModal() {
  const [open, setOpen] = useState(false)
  const [boxStyle, setBoxStyle] = useState<ParcelBoxStyle>('kraft_red')
  const [pickTab, setPickTab] = useState<'decor' | 'fixtures'>('decor')
  const [title, setTitle] = useState(() => getActiveSeason() === 'winter' ? '给你的暖冬小快递' : '给你的圣诞小快递')
  const [body, setBody] = useState('')
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    setStatus(null)
    setError(null)
    eventBus.emit('PANEL_CLOSED', { panel: 'parcel' })
  }, [])

  useEffect(() => {
    const onOpen = () => {
      setOpen(true)
      setStatus(null)
      setError(null)
      setPicked({})
      setTitle(getActiveSeason() === 'winter' ? '给你的暖冬小快递' : '给你的圣诞小快递')
      eventBus.emit('PANEL_OPENED', { panel: 'parcel' })
    }
    eventBus.on('OPEN_PARCEL_SEND', onOpen)
    return () => {
      eventBus.off('OPEN_PARCEL_SEND', onOpen)
    }
  }, [])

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

  const totalCount = Object.values(picked).reduce((sum, n) => sum + (n ?? 0), 0)

  function adjustQty(id: string, delta: number, maxPerItem = 3) {
    setPicked((prev) => {
      const cur = prev[id] ?? 0
      const next = Math.max(0, Math.min(maxPerItem, cur + delta))
      if (delta > 0 && totalCount >= 8) return prev
      const copy = { ...prev }
      if (next === 0) delete copy[id]
      else copy[id] = next
      return copy
    })
  }

  async function handleSend() {
    const items = Object.entries(picked)
      .filter(([, qty]) => (qty ?? 0) > 0)
      .map(([item_id, qty]) => ({ item_id, qty: qty ?? 1 }))
    if (!items.length || sending) return
    setSending(true)
    setError(null)
    setStatus(null)
    try {
      await api('/api/warehouse/parcels', {
        method: 'POST',
        body: JSON.stringify({
          box_style: boxStyle,
          card_title: title.trim() || (getActiveSeason() === 'winter' ? '给你的暖冬小快递' : '给你的圣诞小快递'),
          card_body: body.trim(),
          items,
        }),
      })
      setStatus(getActiveSeason() === 'winter' ? '暖冬快递已稳稳送到小屋门口啦！等她走近拆箱吧。' : '圣诞快递已稳稳送到小屋门口啦！等她走近拆箱吧。')
      setPicked({})
      setBody('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '寄送快递失败，请重试')
    } finally {
      setSending(false)
    }
  }

  if (!open) return null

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
        aria-label={getActiveSeason() === 'winter' ? '手工打包暖冬快递' : '手工打包圣诞快递'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wh-head">
          <div className="wh-title-wrap">
            <PixelIcon name="send" size={24} />
            <h2 className="wh-title">{getActiveSeason() === 'winter' ? '手工打包暖冬快递' : '手工打包圣诞快递'}</h2>
          </div>
          <button type="button" className="px-btn wh-close" aria-label="关闭寄件台" onClick={close}>
            <PixelIcon name="close" size={16} />
          </button>
        </div>

        <div className="wh-tabs">
          <div className="wh-tab-group">
            {(
              [
                ['kraft_red', '红缎带牛皮盒', '/art-v2/home/parcel-kraft-red.png'],
                ['pine_gold', '松绿金带礼箱', '/art-v2/home/parcel-pine-gold.png'],
              ] as const
            ).map(([style, label, img]) => (
              <button
                key={style}
                type="button"
                className={`wh-tab${boxStyle === style ? ' is-active' : ''}`}
                onClick={() => setBoxStyle(style)}
              >
                <img src={img} alt={label} className="wh-sprite-img" width={20} height={18} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <span className="wh-badge is-owned">已装入 {totalCount} / 8 件</span>
        </div>

        <div className="wh-tab-group" role="tablist" aria-label="挑选快递品类">
          <button
            type="button"
            role="tab"
            aria-selected={pickTab === 'decor'}
            className={`wh-tab${pickTab === 'decor' ? ' is-active' : ''}`}
            onClick={() => setPickTab('decor')}
          >
            <PixelIcon name="gift" size={16} />
            <span>客厅与桌面摆件 ({DECOR_CATALOG.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pickTab === 'fixtures'}
            className={`wh-tab${pickTab === 'fixtures' ? ' is-active' : ''}`}
            onClick={() => setPickTab('fixtures')}
          >
            <PixelIcon name="home" size={16} />
            <span>大件家具与电脑 ({FIXTURE_STYLES.length})</span>
          </button>
        </div>

        <div className="parcel-pick-grid">
          {pickTab === 'decor'
            ? DECOR_CATALOG.map((spec) => {
                const qty = picked[spec.id] ?? 0
                return (
                  <div key={spec.id} className={`parcel-pick-row${qty > 0 ? ' is-picked' : ''}`}>
                    <img src={spec.previewUrl} alt={spec.name} className="wh-sprite-img" width={28} height={28} />
                    <span className="parcel-pick-name">{spec.name}</span>
                    <div className="parcel-qty-ctrl">
                      <button
                        type="button"
                        className="parcel-qty-btn"
                        aria-label={`减少 ${spec.name}`}
                        disabled={qty === 0}
                        onClick={() => adjustQty(spec.id, -1, 3)}
                      >
                        -
                      </button>
                      <span className="parcel-qty-val">{qty}</span>
                      <button
                        type="button"
                        className="parcel-qty-btn"
                        aria-label={`增加 ${spec.name}`}
                        disabled={totalCount >= 8 || qty >= 3}
                        onClick={() => adjustQty(spec.id, 1, 3)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )
              })
            : FIXTURE_STYLES.map((st) => {
                const qty = picked[st.item_id] ?? 0
                return (
                  <div key={st.item_id} className={`parcel-pick-row${qty > 0 ? ' is-picked' : ''}`}>
                    <img src={st.previewUrl} alt={st.name} className="wh-sprite-img" width={28} height={28} />
                    <span className="parcel-pick-name">
                      {st.name}（{st.scene === 'study' ? '2F' : '1F'}）
                    </span>
                    <div className="parcel-qty-ctrl">
                      <button
                        type="button"
                        className="parcel-qty-btn"
                        aria-label={`取消 ${st.name}`}
                        disabled={qty === 0}
                        onClick={() => adjustQty(st.item_id, -1, 1)}
                      >
                        -
                      </button>
                      <span className="parcel-qty-val">{qty}</span>
                      <button
                        type="button"
                        className="parcel-qty-btn"
                        aria-label={`添加 ${st.name}`}
                        disabled={totalCount >= 8 || qty >= 1}
                        onClick={() => adjustQty(st.item_id, 1, 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )
              })}
        </div>

        <label className="parcel-form-field">
          <span>贺卡标题</span>
          <input
            type="text"
            className="parcel-input"
            maxLength={40}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={getActiveSeason() === 'winter' ? '给你的暖冬小快递' : '给你的圣诞小快递'}
          />
        </label>

        <label className="parcel-form-field">
          <span>手写附卡寄语（她拆箱时才会看见）</span>
          <textarea
            className="parcel-textarea"
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              getActiveSeason() === 'winter'
                ? '写几句悄悄话，比如希望她把小熊与黑猫玩偶摆在书桌哪一边……'
                : '写几句悄悄话，比如希望她把圣诞树摆在客厅哪一边……'
            }
          />
        </label>

        {error && <p className="wh-error">{error}</p>}
        {status && <p className="wh-status">{status}</p>}

        <div className="wh-actions">
          <button type="button" className="px-btn" onClick={close}>
            返回
          </button>
          <button
            type="button"
            className="px-btn px-btn-accent"
            disabled={totalCount === 0 || sending}
            onClick={handleSend}
          >
            <PixelIcon name="gift" size={16} />
            <span>{sending ? '正在寄出…' : '寄送到小屋门口'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
