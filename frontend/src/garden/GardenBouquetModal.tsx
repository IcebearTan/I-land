import { useEffect, useState } from 'react'
import { getFlowerIconDataUrl } from '../game/art/gardenFlowers'
import { GardenGlyph } from './GardenGlyph'
import type { FlowerId, GardenAlmanacItem, GardenBouquetItem, GardenVaseState } from './types'

interface Props {
  open: boolean
  actor: 'bear' | 'her'
  almanac: GardenAlmanacItem[]
  bouquets: GardenBouquetItem[]
  vase: GardenVaseState
  busy: boolean
  onOpenBouquet: (id: number) => void
  onSendFromBasket: (flowerId: FlowerId, message: string) => Promise<boolean>
  onPlaceVase: (flowerId: FlowerId | '', coNurtured: boolean) => void
  onClose: () => void
}

function fmtDate(iso: string): string {
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`
  const d = new Date(utc)
  if (Number.isNaN(d.getTime())) return ''
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${mi}`
}

export function GardenBouquetModal({
  open,
  actor,
  almanac,
  bouquets,
  vase,
  busy,
  onOpenBouquet,
  onSendFromBasket,
  onPlaceVase,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'bouquets' | 'basket'>('bouquets')
  const [sendingId, setSendingId] = useState<FlowerId | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const basketItems = almanac.filter((item) => item.my_basket > 0)
  const unreadCount = bouquets.filter((b) => b.unread).length

  async function submitSend(fid: FlowerId) {
    const ok = await onSendFromBasket(fid, message)
    if (ok) {
      setSendingId(null)
      setMessage('')
      setTab('bouquets')
    }
  }

  return (
    <div className="garden-modal-backdrop" role="dialog" aria-modal="true" aria-label="邮花篮与花束" onClick={onClose}>
      <div className="wood-panel garden-modal" onClick={(e) => e.stopPropagation()}>
        <div className="garden-modal-head">
          <div className="px-ribbon">
            <GardenGlyph name="gift" size={16} />
            <span>邮花篮与花束</span>
          </div>
          <button type="button" className="px-slot" aria-label="关闭邮花篮" onClick={onClose}>
            <GardenGlyph name="close" size={16} />
          </button>
        </div>

        <div className="garden-modal-body">
          <div className="garden-tabs">
            <button
              type="button"
              className={`garden-tab-btn${tab === 'bouquets' ? ' is-active' : ''}`}
              onClick={() => setTab('bouquets')}
            >
              花束往来{unreadCount > 0 ? ` (${unreadCount} 待拆)` : ''}
            </button>
            <button
              type="button"
              className={`garden-tab-btn${tab === 'basket' ? ' is-active' : ''}`}
              onClick={() => setTab('basket')}
            >
              我的花篮 ({basketItems.reduce((acc, it) => acc + it.my_basket, 0)})
            </button>
          </div>

          {vase.flower_id && (
            <div className="garden-list-card" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <img
                  src={getFlowerIconDataUrl(vase.flower_id, vase.co_nurtured)}
                  alt={vase.flower_name}
                  width={28}
                  height={30}
                  className="garden-pixel-icon"
                />
                <div className="garden-plot-meta">
                  园艺台花瓶当前展示：{vase.flower_name}（由 {vase.updated_by_display || '岛民'} 插花）
                </div>
              </div>
              <button
                type="button"
                className="garden-chip-btn"
                disabled={busy}
                onClick={() => onPlaceVase('', false)}
              >
                撤下
              </button>
            </div>
          )}

          {tab === 'bouquets' ? (
            <div className="garden-list">
              {bouquets.length === 0 ? (
                <div className="garden-list-card">
                  <div className="garden-plot-meta">还没有互送过花束。等花盛开后，采一朵扎成花束附一句话送给对方吧。</div>
                </div>
              ) : (
                bouquets.map((b) => (
                  <article key={b.id} className={`garden-list-card${b.unread ? ' is-unread' : ''}`}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <img
                          src={getFlowerIconDataUrl(b.flower_id, b.co_nurtured)}
                          alt={b.flower_name}
                          width={32}
                          height={35}
                          className="garden-pixel-icon"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="garden-plot-title" style={{ fontSize: 14 }}>
                            <span>{b.from_display} 送给 {b.to_display} · {b.flower_name}</span>
                            {b.co_nurtured && (
                              <span className="garden-badge garden-badge-star">
                                <GardenGlyph name="spark" size={12} />
                                双人星光
                              </span>
                            )}
                          </div>
                          <div className="garden-plot-meta">{fmtDate(b.created_at)}</div>
                        </div>
                      </div>

                      {b.unread ? (
                        <button
                          type="button"
                          className="garden-chip-btn garden-chip-primary"
                          disabled={busy}
                          onClick={() => onOpenBouquet(b.id)}
                        >
                          <GardenGlyph name="gift" size={14} />
                          拆开这束花
                        </button>
                      ) : b.to_user === actor ? (
                        <button
                          type="button"
                          className="garden-chip-btn"
                          disabled={busy}
                          onClick={() => onPlaceVase(b.flower_id, b.co_nurtured)}
                        >
                          插进花瓶
                        </button>
                      ) : (
                        <span className="garden-badge">{b.opened_at ? '对方已拆封' : '等待对方拆封'}</span>
                      )}
                    </div>

                    {!b.unread && (
                      <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--px-divider)', fontSize: 14, color: 'var(--px-ink)' }}>
                        {b.message ? `“${b.message}”` : '（没有附字条，只留了一阵花香）'}
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          ) : (
            <div className="garden-list">
              {basketItems.length === 0 ? (
                <div className="garden-list-card">
                  <div className="garden-plot-meta">花篮暂时空着。采收盛开的花朵后就会收进这里，可以随时扎花束送给对方。</div>
                </div>
              ) : (
                basketItems.map((item) => (
                  <article key={item.id} className="garden-list-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          src={getFlowerIconDataUrl(item.id, item.starlight_discovered)}
                          alt={item.name}
                          width={32}
                          height={35}
                          className="garden-pixel-icon"
                        />
                        <div>
                          <div className="garden-plot-title" style={{ fontSize: 14 }}>
                            {item.name} × {item.my_basket}
                          </div>
                          <div className="garden-plot-meta">{item.meaning}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="garden-chip-btn"
                          disabled={busy}
                          onClick={() => onPlaceVase(item.id, item.starlight_discovered)}
                        >
                          插进花瓶
                        </button>
                        <button
                          type="button"
                          className="garden-chip-btn garden-chip-primary"
                          disabled={busy}
                          onClick={() => {
                            setSendingId(sendingId === item.id ? null : item.id)
                            setMessage('')
                          }}
                        >
                          <GardenGlyph name="send" size={14} />
                          送给对方
                        </button>
                      </div>
                    </div>

                    {sendingId === item.id && (
                      <div className="garden-inline-form">
                        <input
                          type="text"
                          className="px-input"
                          maxLength={80}
                          placeholder="附一句送花卡片的话（可留空）"
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void submitSend(item.id)
                          }}
                        />
                        <button
                          type="button"
                          className="garden-chip-btn garden-chip-primary"
                          disabled={busy}
                          onClick={() => void submitSend(item.id)}
                        >
                          确认送出
                        </button>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
