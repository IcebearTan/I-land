import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { GardenGlyph } from '../garden/GardenGlyph'
import type { useIslandAudio } from '../audio/useIslandAudio'
import { characterId } from '../characters'
import { eventBus, type DayTick, type Phase } from '../game/EventBus'
import { useIslanders } from '../islanders'
import type { Meta, User } from '../types'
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
}

function visitCopy(visit: Visit | null): string {
  if (!visit) return '还没留下足迹'
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(visit.last_seen) ? visit.last_seen : `${visit.last_seen}Z`
  const mins = Math.max(0, Math.floor((Date.now() - new Date(utc).getTime()) / 60000))
  if (!Number.isFinite(mins)) return '曾来过小岛'
  if (mins < 2) return '刚刚在岛上'
  if (mins < 60) return `${mins} 分钟前来过`
  if (mins < 1440) return `${Math.floor(mins / 60)} 小时前来过`
  return `${Math.floor(mins / 1440)} 天前来过`
}

function daysTogether(startDate: string): number {
  const start = new Date(`${startDate}T00:00:00`)
  if (Number.isNaN(start.getTime())) return 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.floor((today.getTime() - start.getTime()) / 86400000) + 1
}

/** Crisp 16x16 pixel menu glyph matching the carved-oak icon set (no rounded strokes). */
function PixelMenuGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="px-icon"
      shapeRendering="crispEdges"
    >
      <rect x="2" y="3" width="12" height="2" fill="#3b2117" />
      <rect x="2" y="7" width="12" height="2" fill="#3b2117" />
      <rect x="2" y="11" width="12" height="2" fill="#3b2117" />
      <rect x="3" y="3" width="10" height="1" fill="#6e4529" />
      <rect x="3" y="7" width="10" height="1" fill="#6e4529" />
      <rect x="3" y="11" width="10" height="1" fill="#6e4529" />
    </svg>
  )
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
    return () => {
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
    const timer = window.setInterval(refresh, 60_000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [user.id])

  const phase: Phase = tick?.phase ?? 'day'
  const days = meta?.start_date ? daysTogether(meta.start_date) : null
  const muted = audio.settings.muted || ['locked', 'blocked', 'error'].includes(audio.playback.status)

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
              setPresenceOpen((v) => !v)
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
                <CharacterPortrait character={companion} size={18} />
                <span className="hud-companion-dot" />
              </span>
            </div>
          </button>
        )}

        <div className="hud-slots" role="toolbar" aria-label="小岛工具栏">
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
            {menuOpen ? <PixelIcon name="close" size={18} /> : <PixelMenuGlyph />}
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

      {!quiet && presenceOpen && (
        <div className="hud-presence-pop px-panel-compact px-pop" role="status">
          <div className="px-portrait-box hud-presence-avatar">
            <CharacterPortrait character={companion} size={32} />
          </div>
          <div className="hud-presence-copy">
            <strong>{islanders[companion]}的足迹</strong>
            <span>
              {presenceError
                ? '暂时读不到足迹'
                : presence === undefined
                  ? '查看足迹中…'
                  : visitCopy(presence)}
            </span>
            {presence?.action_note && <span className="presence-note">{presence.action_note}</span>}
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
      )}

      {!quiet && showTip && (
        <div className="hud-tip px-panel-dark px-pop" role="status">
          WASD / 点击地面漫步 · 靠近按 E 互动
        </div>
      )}
    </div>
  )
}
