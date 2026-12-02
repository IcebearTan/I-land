import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import { characterId, normalizeOutfit, OUTFIT_CATALOG, type OutfitId } from '../../characters'
import { eventBus } from '../../game/EventBus'
import { useIslanders } from '../../islanders'
import type { User } from '../../types'
import { getUnlockedOutfits, onFeaturesChange } from '../../visual/season'
import { CharacterPortrait } from '../CharacterPortrait'
import { PixelIcon } from '../PixelIcon'
import './wardrobe.css'

interface WardrobeResponse {
  season: string
  unlocked_outfits?: OutfitId[]
  current_outfit: OutfitId
  companion_outfit: OutfitId
  members: { bear: OutfitId; her: OutfitId }
}

/** 阶段 3A 双人衣橱面板：走近客厅玄关衣帽架或由快捷菜单打开，换装实时同步全岛 6 大场景。 */
export function WardrobePanel({
  user,
  onUserChange,
}: {
  user: User
  onUserChange: (next: User) => void
}) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState<OutfitId>(normalizeOutfit(user.outfit))
  const [companionOutfit, setCompanionOutfit] = useState<OutfitId>('default')
  const [unlockedOutfits, setUnlockedOutfits] = useState<OutfitId[]>(() => getUnlockedOutfits())
  const [saving, setSaving] = useState<OutfitId | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const me = characterId(user.sprite, user.account)
  const companion = me === 'bear' ? 'her' : 'bear'
  const islanders = useIslanders()

  useEffect(() => {
    setCurrent(normalizeOutfit(user.outfit))
  }, [user.outfit])

  useEffect(() => {
    return onFeaturesChange((f) => setUnlockedOutfits(f.unlockedOutfits))
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    setStatusMsg(null)
    setErrorMsg(null)
    eventBus.emit('PANEL_CLOSED', { panel: 'wardrobe' })
  }, [])

  useEffect(() => {
    const onOpen = () => {
      setOpen(true)
      setStatusMsg(null)
      setErrorMsg(null)
      eventBus.emit('PANEL_OPENED', { panel: 'wardrobe' })
      api<WardrobeResponse>('/api/wardrobe')
        .then((res) => {
          setCurrent(normalizeOutfit(res.current_outfit))
          setCompanionOutfit(normalizeOutfit(res.companion_outfit))
          if (Array.isArray(res.unlocked_outfits) && res.unlocked_outfits.length > 0) {
            const clientAllowed = getUnlockedOutfits()
            setUnlockedOutfits(res.unlocked_outfits.filter((o) => clientAllowed.includes(o)))
          }
        })
        .catch(() => {})
    }
    eventBus.on('OPEN_WARDROBE', onOpen)
    return () => {
      eventBus.off('OPEN_WARDROBE', onOpen)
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

  async function handleEquip(outfitId: OutfitId) {
    if (saving || outfitId === current) return
    setSaving(outfitId)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const res = await api<WardrobeResponse>('/api/wardrobe/outfit', {
        method: 'PUT',
        body: JSON.stringify({ outfit: outfitId }),
      })
      const next = normalizeOutfit(res.current_outfit)
      setCurrent(next)
      setCompanionOutfit(normalizeOutfit(res.companion_outfit))
      onUserChange({ ...user, outfit: next })
      const meta = OUTFIT_CATALOG.find((item) => item.id === next)
      setStatusMsg(`已换上「${meta?.name ?? next}」，全岛场景同步生效`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '换装没有保存成功，再试一次吧')
    } finally {
      setSaving(null)
    }
  }

  if (!open) return null

  const companionMeta = OUTFIT_CATALOG.find((o) => o.id === companionOutfit)

  return (
    <div
      className="modal-mask"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        className="wood-panel modal-panel wardrobe-panel px-font px-pop"
        role="dialog"
        aria-modal="true"
        aria-label="玄关衣帽架 · 岛屿衣橱"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wardrobe-head">
          <div className="px-ribbon">
            <PixelIcon name="spark" size={16} />
            <span>岛屿衣橱</span>
          </div>
          <button type="button" className="px-slot wardrobe-close" aria-label="关闭衣橱" onClick={close}>
            <PixelIcon name="close" size={16} />
          </button>
        </div>

        <div className="wardrobe-stage">
          <div className="wardrobe-figure">
            <div className="wardrobe-portrait-box is-self">
              <CharacterPortrait character={me} outfit={current} size={64} />
            </div>
            <span className="wardrobe-name">{islanders[me]}（我）</span>
          </div>
          <div className="wardrobe-heart" aria-hidden="true">
            <PixelIcon name="heart" size={16} />
          </div>
          <div className="wardrobe-figure">
            <div className="wardrobe-portrait-box">
              <CharacterPortrait character={companion} outfit={companionOutfit} size={64} />
            </div>
            <span className="wardrobe-name">
              {islanders[companion]} · {companionMeta?.name ?? '日常田园装'}
            </span>
          </div>
        </div>

        <div className="wardrobe-grid" role="list">
          {OUTFIT_CATALOG.filter((item) => unlockedOutfits.includes(item.id)).map((item) => {
            const active = item.id === current
            const busy = saving === item.id
            const desc = me === 'bear' ? item.bearDesc : item.herDesc
            return (
              <button
                key={item.id}
                type="button"
                role="listitem"
                className={`wardrobe-card${active ? ' is-active' : ''}`}
                disabled={Boolean(saving)}
                onClick={() => void handleEquip(item.id)}
              >
                <div className="wardrobe-card-avatar">
                  <CharacterPortrait character={me} outfit={item.id} size={48} />
                </div>
                <div className="wardrobe-card-info">
                  <div className="wardrobe-card-top">
                    <span className="wardrobe-card-title">{item.name}</span>
                    <span className="wardrobe-tag">{active ? '穿着中' : busy ? '换装中…' : item.seasonTag}</span>
                  </div>
                  <p className="wardrobe-card-desc">{desc}</p>
                </div>
              </button>
            )
          })}
        </div>

        {(statusMsg || errorMsg) && (
          <div className={`wardrobe-feedback${errorMsg ? ' is-error' : ''}`} role="status">
            {errorMsg ?? statusMsg}
          </div>
        )}
      </div>
    </div>
  )
}
