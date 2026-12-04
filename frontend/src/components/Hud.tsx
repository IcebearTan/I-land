import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { GardenGlyph } from '../garden/GardenGlyph'
import type { useIslandAudio } from '../audio/useIslandAudio'
import { characterId } from '../characters'
import { eventBus, type DayTick, type Phase, type RealtimeRoomId } from '../game/EventBus'
import { useIslanders } from '../islanders'
import { formatStudyClock } from '../study/StudyTimerReadout'
import type { Meta, User } from '../types'
import { isDecorEnabled, onFeaturesChange } from '../visual/season'
import { CharacterPortrait } from './CharacterPortrait'
import { PixelIcon, type PixelIconName } from './PixelIcon'
import './hud.css'

const PHASE_LABEL: Record<Phase, string> = {
  dawn: '黎明',
  day: '白天',
  dusk: '黄昏',
  night: '星夜',
}

interface Visit {
  last_seen: string
  action_note: string | null
  online_room?: RealtimeRoomId | null
  study_active?: boolean
  study_phase?: 'idle' | 'focusing' | 'resting' | 'stopwatch'
  study_ends_at_ms?: number
  study_goal?: string
  outfit?: 'default' | 'summer_cat' | 'winter' | 'christmas'
  server_now_ms?: number
}

function visitCopy(visit: Visit | null): string {
  if (!visit) return '还没留下足迹'
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(visit.last_seen) ? visit.last_seen : `${visit.last_seen}Z`
  const mins = Math.max(0, Math.floor((Date.now() - new Date(utc).getTime()) / 60000))
  if (!Number.isFinite(mins)) return '曾来过小岛'
  if (mins < 2) return '刚刚来过岛上'
  if (mins < 60) return `${mins} 分钟前来过`
  if (mins < 1440) return `${Math.floor(mins / 60)} 小时前来过`
  return `${Math.floor(mins / 1440)} 天前来过`
}

function formatPresenceCopy(visit: Visit | null): { primary: string; note: string | null } {
  if (!visit) return { primary: '还没留下足迹', note: null }
  const remainSec =
    visit.study_phase === 'focusing' &&
    typeof visit.study_ends_at_ms === 'number' &&
    visit.study_ends_at_ms > 0 &&
    typeof visit.server_now_ms === 'number'
      ? Math.max(0, Math.ceil((visit.study_ends_at_ms - visit.server_now_ms) / 1000))
      : 0

  if (visit.online_room === 'study') {
    if (visit.study_active) {
      const goal = (visit.study_goal || '').trim()
      return {
        primary: goal ? `此刻正在阁楼自习（${goal}）` : '此刻正在阁楼书房专注',
        note: remainSec > 0 ? `本轮剩余 ${formatStudyClock(remainSec)}` : '自由计时进行中',
      }
    }
    if (visit.study_phase === 'resting') {
      return { primary: '此刻正在阁楼书房小憩', note: null }
    }
    return { primary: '此刻正在阁楼书房', note: null }
  }
  if (visit.online_room === 'island') return { primary: '此刻正在主岛漫步', note: null }
  if (visit.online_room === 'garden') return { primary: '此刻正在海风花圃', note: null }
  if (visit.online_room === 'seaside') return { primary: '此刻正在海边吹风', note: null }
  if (visit.online_room === 'interior') return { primary: '此刻正在小屋客厅', note: null }
  if (visit.online_room === 'grove') return { primary: '此刻正在古橡树林', note: null }

  if (visit.study_active) {
    return {
      primary: visitCopy(visit),
      note:
        visit.study_phase === 'focusing' && remainSec > 0
          ? `阁楼番茄钟进行中 · 剩余 ${formatStudyClock(remainSec)}`
          : '阁楼自由计时进行中',
    }
  }

  const rawNote = (visit.action_note || '').trim()
  const safeNote = rawNote && !rawNote.startsWith('正在阁楼') ? rawNote : null
  return { primary: visitCopy(visit), note: safeNote }
}

function daysTogether(startDate: string): number {
  const start = new Date(`${startDate}T00:00:00`)
  if (Number.isNaN(start.getTime())) return 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.floor((today.getTime() - start.getTime()) / 86400000) + 1
}

/**
 * Stardew-inspired unified HUD:
 * - Uncrushed carved wooden clock/day board + compact 2-slot quick bar (audio + vertical right drawer).
 * - Secondary actions (study room, calendar, settings, depart) live neatly in the right-side dropdown
 *   so the top bar stays spacious on mobile phones and scales cleanly as island features grow.
 */
export function Hud({
  user,
  audio,
  onDepart,
  quiet = false,
  studyLit = false,
}: {
  user: User
  audio: ReturnType<typeof useIslandAudio>
  onDepart: () => void
  quiet?: boolean
  studyLit?: boolean
}) {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [decorEnabled, setDecorEnabled] = useState(() => isDecorEnabled())
  const [presence, setPresence] = useState<Visit | null | undefined>(undefined)
  const [presenceError, setPresenceError] = useState(false)
  const [presenceOpen, setPresenceOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [showTip, setShowTip] = useState(true)
  const [tick, setTick] = useState<DayTick | null>(null)
  const hudRef = useRef<HTMLDivElement | null>(null)
  const character = characterId(user.sprite, user.account)
  const companion = character === 'bear' ? 'her' : 'bear'
  const islanders = useIslanders()

  useEffect(() => {
    api<Meta>('/api/meta').then(setMeta).catch(() => setMeta(null))
    const onTick = (t: DayTick) => setTick(t)
    const onPanelOpened = () => {
      setMenuOpen(false)
      setPresenceOpen(false)
    }
    eventBus.on('DAY_TICK', onTick)
    eventBus.on('PANEL_OPENED', onPanelOpened)
    const tipTimer = window.setTimeout(() => setShowTip(false), 5500)
    const unsubFeatures = onFeaturesChange((f) => setDecorEnabled(f.decorEnabled))
    return () => {
      unsubFeatures()
      eventBus.off('DAY_TICK', onTick)
      eventBus.off('PANEL_OPENED', onPanelOpened)
      window.clearTimeout(tipTimer)
    }
  }, [])

  useEffect(() => {
    if (!menuOpen && !presenceOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (hudRef.current && !hudRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
        setPresenceOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setPresenceOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen, presenceOpen])

  useEffect(() => {
    const controller = new AbortController()
    const refresh = () =>
      api<{ visit: Visit | null }>('/api/presence', { signal: controller.signal })
        .then((r) => {
          setPresence(r.visit)
          setPresenceError(false)
        })
        .catch(() => {
          if (!controller.signal.aborted) setPresenceError(true)
        })
    void refresh()
    const onOnlineRooms = ({ onlineRooms }: { onlineRooms: Partial<Record<'bear' | 'her', RealtimeRoomId>> }) => {
      const nextRoom = onlineRooms[companion] ?? null
      setPresence((prev) => {
        if (!prev) {
          if (!nextRoom) return prev
          return { last_seen: new Date().toISOString(), action_note: null, online_room: nextRoom }
        }
        if (prev.online_room === nextRoom) return prev
        return { ...prev, online_room: nextRoom }
      })
      if (nextRoom === 'study') void refresh()
    }
    eventBus.on('ONLINE_ROOMS_UPDATED', onOnlineRooms)
    const timer = window.setInterval(refresh, 30_000)
    return () => {
      controller.abort()
      eventBus.off('ONLINE_ROOMS_UPDATED', onOnlineRooms)
      window.clearInterval(timer)
    }
  }, [user.id, companion])

  const phase: Phase = tick?.phase ?? 'day'
  const days = meta?.start_date ? daysTogether(meta.start_date) : null
  const muted = audio.settings.muted || ['locked', 'blocked', 'error'].includes(audio.playback.status)
  const partnerOnline = Boolean(presence?.online_room)

  function toggleAudio() {
    if (muted) audio.start()
    else audio.change({ muted: true }, true)
  }

  function runMenuAction(action: () => void) {
    setMenuOpen(false)
    action()
  }

  return (
    <div ref={hudRef} className={`hud px-font${quiet ? ' hud-quiet' : ''}`}>
      <div className="hud-cluster">
        {!quiet && (
          <button
            type="button"
            className="hud-board px-panel-compact"
            aria-expanded={presenceOpen}
            title="查看对方足迹"
            onClick={() => {
              setMenuOpen(false)
              const next = !presenceOpen
              setPresenceOpen(next)
              if (next) {
                api<{ visit: Visit | null }>('/api/presence')
                  .then((r) => {
                    setPresence(r.visit)
                    setPresenceError(false)
                  })
                  .catch(() => setPresenceError(true))
              }
            }}
          >
            <div className="hud-board-top">
              <PixelIcon name={phase as PixelIconName} size={20} />
              <span className="hud-time">{tick?.time ?? '--:--'}</span>
              <span className="hud-phase-tag">{PHASE_LABEL[phase]}</span>
            </div>
            <div className="hud-board-divider" aria-hidden="true" />
            <div className="hud-board-bot">
              <span className="hud-days-label">
                {days !== null ? `第 ${days} 天` : meta?.site_title ?? 'I-land'}
              </span>
              <span className="hud-companion-chip">
                {partnerOnline && <span className="hud-online-tag">在线</span>}
                <span className="hud-companion-avatar">
                  <CharacterPortrait character={companion} outfit={presence?.outfit ?? meta?.outfits?.[companion]} size={18} />
                  <span className={`hud-companion-dot${partnerOnline ? ' is-online' : ''}`} />
                </span>
              </span>
            </div>
          </button>
        )}

        <div className="hud-slots" role="toolbar" aria-label="小岛工具栏">
          {quiet && (
            <button
              type="button"
              className={`px-slot hud-slot-rel${presenceOpen ? ' is-active' : ''}`}
              aria-expanded={presenceOpen}
              title={partnerOnline ? `${islanders[companion]}在线 · 点击查看位置` : `查看${islanders[companion]}足迹`}
              aria-label={partnerOnline ? `${islanders[companion]}在线` : `查看${islanders[companion]}足迹`}
              onClick={() => {
                setMenuOpen(false)
                const next = !presenceOpen
                setPresenceOpen(next)
                if (next) {
                  api<{ visit: Visit | null }>('/api/presence')
                    .then((r) => {
                      setPresence(r.visit)
                      setPresenceError(false)
                    })
                    .catch(() => setPresenceError(true))
                }
              }}
            >
              <span className="hud-companion-avatar">
                <CharacterPortrait character={companion} outfit={presence?.outfit ?? meta?.outfits?.[companion]} size={18} />
                <span className={`hud-companion-dot${partnerOnline ? ' is-online' : ''}`} />
              </span>
            </button>
          )}
          <button
            type="button"
            className={`px-slot${muted ? ' is-active' : ''}`}
            aria-pressed={muted}
            title={muted ? '开启小岛声音' : '静音'}
            aria-label={muted ? '开启声音' : '静音'}
            onClick={toggleAudio}
          >
            <PixelIcon name={muted ? 'sound-off' : 'sound-on'} size={22} />
          </button>
          <button
            type="button"
            className={`px-slot hud-slot-rel${menuOpen ? ' is-active' : ''}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title={menuOpen ? '收起小岛菜单' : !quiet && studyLit ? '小岛菜单（阁楼正在亮灯）' : '展开小岛菜单'}
            aria-label={menuOpen ? '收起小岛菜单' : '打开小岛菜单'}
            onClick={() => {
              setPresenceOpen(false)
              setMenuOpen((v) => !v)
            }}
          >
            {menuOpen ? <PixelIcon name="close" size={18} /> : <PixelIcon name="menu" size={18} />}
            {!quiet && studyLit && !menuOpen && <span className="hud-study-dot" aria-hidden="true" />}
          </button>

          {menuOpen && (
            <div className="hud-menu-pop px-panel-compact px-pop" role="menu" aria-label="小岛快捷菜单">
              {!quiet && (
                <button
                  type="button"
                  role="menuitem"
                  className="hud-menu-item"
                  onClick={() =>
                    runMenuAction(() => eventBus.emit('TRAVEL_REQUEST', { from: 'island', to: 'study' }))
                  }
                >
                  <PixelIcon name="book" size={18} />
                  <span className="hud-menu-label">阁楼书房</span>
                  {studyLit && <span className="hud-menu-badge">亮灯</span>}
                </button>
              )}
              {!quiet && (
                <button
                  type="button"
                  role="menuitem"
                  className="hud-menu-item"
                  onClick={() =>
                    runMenuAction(() => eventBus.emit('TRAVEL_REQUEST', { from: 'island', to: 'garden' }))
                  }
                >
                  <GardenGlyph name="flower" size={18} />
                  <span className="hud-menu-label">海风花圃</span>
                </button>
              )}
              {!quiet && (
                <button
                  type="button"
                  role="menuitem"
                  className="hud-menu-item"
                  onClick={() => runMenuAction(() => eventBus.emit('OPEN_CALENDAR', {}))}
                >
                  <PixelIcon name="calendar" size={18} />
                  <span className="hud-menu-label">记忆日历</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="hud-menu-item"
                onClick={() => runMenuAction(() => eventBus.emit('OPEN_WARDROBE', {}))}
              >
                <PixelIcon name="spark" size={18} />
                <span className="hud-menu-label">岛屿衣橱</span>
              </button>
              {decorEnabled && (
                <button
                  type="button"
                  role="menuitem"
                  className="hud-menu-item"
                  onClick={() => runMenuAction(() => eventBus.emit('OPEN_WAREHOUSE', {}))}
                >
                  <PixelIcon name="gift" size={18} />
                  <span className="hud-menu-label">共享仓库</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="hud-menu-item"
                onClick={() => runMenuAction(() => eventBus.emit('OPEN_SETTINGS', {}))}
              >
                <PixelIcon name="settings" size={18} />
                <span className="hud-menu-label">小岛设置</span>
              </button>
              <div className="hud-menu-divider" aria-hidden="true" />
              <button
                type="button"
                role="menuitem"
                className="hud-menu-item"
                onClick={() => runMenuAction(onDepart)}
              >
                <PixelIcon name="boat" size={18} />
                <span className="hud-menu-label">暂别小岛</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {presenceOpen && (() => {
        const formatted = presence ? formatPresenceCopy(presence) : { primary: '还没留下足迹', note: null }
        return (
          <div className="hud-presence-pop px-panel-compact px-pop" role="status">
            <div className="px-portrait-box hud-presence-avatar">
              <CharacterPortrait character={companion} outfit={presence?.outfit ?? meta?.outfits?.[companion]} size={32} />
            </div>
            <div className="hud-presence-copy">
              <strong>{islanders[companion]}的足迹</strong>
              <span>
                {presenceError
                  ? '暂时读不到足迹'
                  : presence === undefined
                    ? '查看足迹中…'
                    : formatted.primary}
              </span>
              {!presenceError && formatted.note && <span className="presence-note">{formatted.note}</span>}
            </div>
            <button
              type="button"
              className="hud-pop-close"
              aria-label="收起足迹"
              onClick={() => setPresenceOpen(false)}
            >
              <PixelIcon name="close" size={14} />
            </button>
          </div>
        )
      })()}

      {!quiet && showTip && (
        <div className="hud-tip px-panel-dark px-pop" role="status">
          WASD / 点击地面漫步 · 靠近按 E 互动
        </div>
      )}
    </div>
  )
}
