import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import {
  DECOR_BY_ID,
  type DecorId,
  type HomeParcelDetail,
  type WarehousePayload,
} from '../../interior/decorCatalog'
import { FIXTURE_ITEM_BY_ID } from '../../interior/fixtureCatalog'
import { eventBus } from '../../game/EventBus'
import { useIslanders } from '../../islanders'
import type { User } from '../../types'
import { getActiveSeason } from '../../visual/season'
import { PixelIcon } from '../PixelIcon'
import './warehouse.css'

/** 阶段 3B 圣诞快递签收与拆箱仪式弹窗：展示礼盒外观 → 拆箱揭晓手写贺卡与装饰 → 直达布置客厅。 */
export function ParcelSignModal({ user }: { user: User }) {
  const [open, setOpen] = useState(false)
  const [parcel, setParcel] = useState<HomeParcelDetail | null>(null)
  const [unboxed, setUnboxed] = useState<HomeParcelDetail | null>(null)
  const [inventory, setInventory] = useState<Record<string, number>>({})
  const [placements, setPlacements] = useState<WarehousePayload['placements']>([])
  const [fixtures, setFixtures] = useState<Record<string, string> | undefined>(undefined)
  const [otherUsed, setOtherUsed] = useState<Record<string, number>>({})
  const [signing, setSigning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const islanders = useIslanders()

  const close = useCallback(() => {
    setOpen(false)
    setUnboxed(null)
    setError(null)
    eventBus.emit('PANEL_CLOSED', { panel: 'parcel' })
  }, [])

  useEffect(() => {
    const onOpen = (payload: { parcelId?: number }) => {
      setOpen(true)
      setUnboxed(null)
      setError(null)
      eventBus.emit('PANEL_OPENED', { panel: 'parcel' })
      api<WarehousePayload>('/api/warehouse')
        .then((res) => {
          setInventory(res.inventory)
          setPlacements(res.placements_by_scene?.home ?? res.placements)
          setFixtures(res.fixtures?.home)
          const studyUsed: Record<string, number> = {}
          for (const p of res.placements_by_scene?.study ?? []) {
            studyUsed[p.item_id] = (studyUsed[p.item_id] ?? 0) + 1
          }
          setOtherUsed(studyUsed)
          const pending = res.parcels.filter((p) => !p.signed_at)
          const target =
            (payload.parcelId ? pending.find((p) => p.id === payload.parcelId) : null) ??
            pending[0] ??
            null
          setParcel(target)
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : '读取快递失败')
        })
    }
    eventBus.on('OPEN_PARCEL_SIGN', onOpen)
    return () => {
      eventBus.off('OPEN_PARCEL_SIGN', onOpen)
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

  async function handleSign() {
    if (!parcel || signing) return
    setSigning(true)
    setError(null)
    try {
      const res = await api<{ parcel: HomeParcelDetail; inventory: Record<string, number> }>(
        `/api/warehouse/parcels/${parcel.id}/sign`,
        { method: 'POST' },
      )
      setUnboxed(res.parcel)
      setInventory(res.inventory)
    } catch (err) {
      setError(err instanceof Error ? err.message : '拆箱签收失败，再试一次吧')
    } finally {
      setSigning(false)
    }
  }

  function handleDecorateNow() {
    const firstDecor = unboxed?.items.find((it) => it.item_id in DECOR_BY_ID && DECOR_BY_ID[it.item_id as DecorId].scenes.includes('home'))
    setOpen(false)
    setUnboxed(null)
    eventBus.emit('PANEL_CLOSED', { panel: 'parcel' })
    eventBus.emit('INTERIOR_DECORATE_START', {
      scene: 'home',
      inventory,
      otherUsed,
      placements,
      fixtures,
      initialItem: firstDecor ? (firstDecor.item_id as DecorId) : null,
    })
  }

  if (!open) return null

  const active = unboxed ?? parcel
  const isWinter = getActiveSeason() === 'winter'
  const boxImg =
    active?.box_style === 'pine_gold'
      ? '/art-v2/home/parcel-pine-gold.png'
      : '/art-v2/home/parcel-kraft-red.png'
  const isRecipient = active ? (user.account ?? user.sprite) === active.to_user : false
  const hasHomeItem = Boolean(
    unboxed?.items.some((it) => {
      if (it.item_id in DECOR_BY_ID) {
        return DECOR_BY_ID[it.item_id as DecorId].scenes.includes('home')
      }
      return FIXTURE_ITEM_BY_ID[it.item_id]?.scene === 'home'
    }),
  )
  const hasStudyItem = Boolean(
    unboxed?.items.some((it) => {
      if (it.item_id in DECOR_BY_ID) {
        return DECOR_BY_ID[it.item_id as DecorId].scenes.includes('study')
      }
      return FIXTURE_ITEM_BY_ID[it.item_id]?.scene === 'study'
    }),
  )

  return (
    <div
      className="modal-mask"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        className="wood-panel modal-panel parcel-modal px-font px-pop"
        role="dialog"
        aria-modal="true"
        aria-label={isWinter ? '暖冬惊喜快递' : '圣诞惊喜快递'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wh-head">
          <div className="wh-title-wrap">
            <PixelIcon name="gift" size={24} />
            <h2 className="wh-title">{unboxed ? '快递已签收 · 拆箱成功' : isWinter ? '门口的暖冬快递' : '门口的圣诞快递'}</h2>
          </div>
          <button type="button" className="px-btn wh-close" aria-label="关闭快递窗" onClick={close}>
            <PixelIcon name="close" size={16} />
          </button>
        </div>

        {error && <p className="wh-error">{error}</p>}

        {!active ? (
          <div className="ks-empty">门口现在没有待签收的快递啦。</div>
        ) : !unboxed ? (
          <div className="parcel-stage">
            <img src={boxImg} alt={isWinter ? '暖冬快递盒' : '圣诞快递盒'} className="parcel-box-art" />
            <p className="parcel-card-title">
              来自 {islanders.bear} 的{isWinter ? '暖冬' : '圣诞'}小快递（内含 {active.item_count} 件心意）
            </p>
            <p className="wh-desc">
              {isRecipient
                ? '礼盒缎带还系得好好的，里面夹着一张手写附卡，拆开签收后礼物会自动收入双人共享仓库。'
                : '这是你亲手寄给她的惊喜快递，等她走近门口拆开签收吧。'}
            </p>
            {isRecipient && (
              <button
                type="button"
                className="px-btn px-btn-accent"
                disabled={signing}
                onClick={handleSign}
              >
                <PixelIcon name="sparkles" size={16} />
                <span>{signing ? '正在拆开缎带…' : '拆开快递并签收'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="parcel-stage">
            <div className="parcel-card-paper">
              <h3 className="parcel-card-title">{unboxed.card_title}</h3>
              <p className="parcel-card-body">
                {unboxed.card_body || (isWinter ? '暖冬快乐！把这份小心意摆进我们的小屋吧。' : '圣诞快乐！把这些小装饰摆进我们的小屋吧。')}
              </p>
              <span className="wh-desc">—— {islanders.bear} 手写附卡</span>
            </div>

            <div className="parcel-unboxed-list">
              {unboxed.items.map((it) => {
                const decorSpec = it.item_id in DECOR_BY_ID ? DECOR_BY_ID[it.item_id as DecorId] : undefined
                const fixtureSpec = FIXTURE_ITEM_BY_ID[it.item_id]
                const previewUrl = decorSpec?.previewUrl ?? fixtureSpec?.previewUrl
                const label = decorSpec?.name ?? fixtureSpec?.name ?? it.item_id
                return (
                  <div key={it.item_id} className="parcel-unboxed-chip">
                    {previewUrl && (
                      <img src={previewUrl} alt={label} className="wh-sprite-img" width={28} height={28} />
                    )}
                    <span>
                      {label} ×{it.qty}
                    </span>
                  </div>
                )
              })}
            </div>

            <p className="wh-status">
              {!hasHomeItem && hasStudyItem
                ? '礼物已自动收入双人共享仓库，爬木梯去二楼阁楼书桌即可摆上啦！'
                : '所有礼物已自动收入双人共享仓库，可以自由摆进客厅或二楼阁楼啦！'}
            </p>

            <div className="wh-actions">
              <button type="button" className="px-btn" onClick={close}>
                先收进仓库
              </button>
              {hasHomeItem && (
                <button type="button" className="px-btn px-btn-accent" onClick={handleDecorateNow}>
                  <PixelIcon name="home" size={16} />
                  <span>立刻去布置客厅</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
