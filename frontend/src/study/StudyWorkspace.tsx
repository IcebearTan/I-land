import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { useIslandAudio } from '../audio/useIslandAudio'
import { characterId } from '../characters'
import { CharacterPortrait } from '../components/CharacterPortrait'
import { PixelIcon } from '../components/PixelIcon'
import { eventBus, type DecorateModeState } from '../game/EventBus'
import type { WarehousePayload } from '../interior/decorCatalog'
import { useIslanders } from '../islanders'
import type { User } from '../types'
import { isDecorEnabled, onFeaturesChange } from '../visual/season'
import { StudyChatPanel } from './StudyChatPanel'
import { StudyPomodoroBar, type TimerCommandPayload } from './StudyPomodoroBar'
import { playStudyChime } from './StudyRoomClient'
import { StudyTimerReadout } from './StudyTimerReadout'
import type {
  StudyAccount,
  StudyAudioMode,
  StudyOverview,
  StudyPhase,
  StudyRangeSummary,
  StudySceneState,
  StudySnapshot,
  StudyTimer,
} from './types'
import './study.css'

const DEFAULT_TIMER = (account: StudyAccount): StudyTimer => ({
  account,
  phase: 'idle',
  focus_minutes: 25,
  break_minutes: 5,
  started_at_ms: 0,
  ends_at_ms: 0,
  goal_text: '',
  synced_with: '',
  version: 0,
})

function mergeTimers(
  prev: { bear: StudyTimer; her: StudyTimer },
  incoming: { bear: StudyTimer; her: StudyTimer },
): { bear: StudyTimer; her: StudyTimer } {
  return {
    bear: incoming.bear.version > 0 && incoming.bear.version >= prev.bear.version ? incoming.bear : prev.bear,
    her: incoming.her.version > 0 && incoming.her.version >= prev.her.version ? incoming.her : prev.her,
  }
}

export function StudyWorkspace({
  user,
  audio,
  transitioning,
}: {
  user: User
  audio: ReturnType<typeof useIslandAudio>
  transitioning: boolean
}) {
  const myAccount: StudyAccount = characterId(user.sprite, user.account)
  const partnerAcc: StudyAccount = myAccount === 'bear' ? 'her' : 'bear'
  const islanders = useIslanders()
  const bearName = islanders.bear || '小熊'
  const herName = islanders.her || '她'
  const names = { bear: bearName, her: herName }
  const partnerName = partnerAcc === 'bear' ? bearName : herName

  const [sceneState, setSceneState] = useState<StudySceneState>({
    connection: { state: 'joining', pending: false },
    members: [],
    timers: { bear: DEFAULT_TIMER('bear'), her: DEFAULT_TIMER('her') },
    latestMessageId: 0,
    lastNudge: null,
    serverOffsetMs: 0,
    audioMode: 'whitenoise',
  })
  const [today, setToday] = useState<StudyRangeSummary | null>(null)
  const [recentGoals, setRecentGoals] = useState<string[]>([])
  const [timerBusy, setTimerBusy] = useState(false)
  const [chatCollapsed, setChatCollapsed] = useState(false)
  const [mobileTab, setMobileTab] = useState<'timer' | 'chat'>('timer')
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 820 : false,
  )
  const [unreadChatCount, setUnreadChatCount] = useState(0)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [wakeLocked, setWakeLocked] = useState(false)
  const [localPose, setLocalPose] = useState<'walking' | 'seated'>('walking')
  const [nearbyLabel, setNearbyLabel] = useState<string | null>(null)
  const [roamNotice, setRoamNotice] = useState<string | null>(null)
  const [decorating, setDecorating] = useState(false)
  const [decorLoading, setDecorLoading] = useState(false)
  const [decorEnabled, setDecorEnabled] = useState(() => isDecorEnabled())
  const roamNoticeTimer = useRef<number | null>(null)
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null)
  const prevPhaseRef = useRef<StudyPhase>('idle')

  useEffect(() => onFeaturesChange((f) => setDecorEnabled(f.decorEnabled)), [])

  useEffect(() => {
    const onDecorState = (st: DecorateModeState) => {
      setDecorating(st.active && st.scene === 'study')
    }
    eventBus.on('INTERIOR_DECORATE_STATE', onDecorState)
    return () => {
      eventBus.off('INTERIOR_DECORATE_STATE', onDecorState)
    }
  }, [])

  const openStudyDecorate = useCallback(async () => {
    if (decorLoading || transitioning) return
    if (decorating) {
      eventBus.emit('INTERIOR_DECORATE_CMD', { action: 'cancel' })
      return
    }
    setDecorLoading(true)
    try {
      const data = await api<WarehousePayload>('/api/warehouse')
      const homeUsed: Record<string, number> = {}
      for (const p of data.placements_by_scene?.home ?? data.placements ?? []) {
        homeUsed[p.item_id] = (homeUsed[p.item_id] ?? 0) + 1
      }
      eventBus.emit('INTERIOR_DECORATE_START', {
        scene: 'study',
        inventory: data.inventory,
        otherUsed: homeUsed,
        placements: data.placements_by_scene?.study ?? [],
        fixtures: data.fixtures?.study,
        initialItem: null,
      })
    } catch {
      setRoamNotice('读取共享仓库失败，稍后再试试装修阁楼吧。')
    } finally {
      setDecorLoading(false)
    }
  }, [decorLoading, decorating, transitioning])

  const refreshOverview = useCallback(() => {
    api<StudyOverview>('/api/study/overview')
      .then((ov) => {
        setToday(ov.today)
        setRecentGoals(ov.recent_goals)
        setSceneState((prev) => ({
          ...prev,
          timers: mergeTimers(prev.timers, ov.timers),
          latestMessageId: Math.max(prev.latestMessageId, ov.latest_message_id),
          serverOffsetMs: ov.server_now_ms - Date.now(),
        }))
        const pPhase = ov.timers[partnerAcc].phase
        const pInRoom = ov.members.some((m) => m.account === partnerAcc)
        eventBus.emit('STUDY_ROOF_STATUS', {
          lit: ov.roof_lit,
          companionFocusing: pPhase === 'focusing' || pPhase === 'stopwatch' || pInRoom,
          companionName: partnerName,
        })
      })
      .catch(() => {})
  }, [partnerAcc, partnerName])

  useEffect(() => {
    refreshOverview()
    const onState = (next: StudySceneState) =>
      setSceneState((prev) => {
        const hasNextTimers = next.timers.bear.version > 0 || next.timers.her.version > 0
        return {
          ...next,
          timers: mergeTimers(prev.timers, next.timers),
          latestMessageId: Math.max(prev.latestMessageId, next.latestMessageId),
          serverOffsetMs: hasNextTimers ? next.serverOffsetMs : prev.serverOffsetMs,
        }
      })
    const onPose = ({ pose }: { pose: 'walking' | 'seated' }) => setLocalPose(pose)
    const onInteraction = ({ label }: { label: string | null }) => setNearbyLabel(label)
    const onNotice = ({ text, focusTab }: { text: string; focusTab?: 'timer' | 'chat' }) => {
      setRoamNotice(text)
      if (focusTab && window.innerWidth <= 820) setMobileTab(focusTab)
      if (roamNoticeTimer.current) window.clearTimeout(roamNoticeTimer.current)
      roamNoticeTimer.current = window.setTimeout(() => setRoamNotice(null), 3600)
    }
    eventBus.on('STUDY_STATE', onState)
    eventBus.on('STUDY_POSE_CHANGED', onPose)
    eventBus.on('INTERACTION_CHANGED', onInteraction)
    eventBus.on('STUDY_INTERACTION_NOTICE', onNotice)
    eventBus.emit('STUDY_REQUEST_STATE', {})
    eventBus.emit('INTERACTION_REQUEST_STATE', {})
    return () => {
      eventBus.off('STUDY_STATE', onState)
      eventBus.off('STUDY_POSE_CHANGED', onPose)
      eventBus.off('INTERACTION_CHANGED', onInteraction)
      eventBus.off('STUDY_INTERACTION_NOTICE', onNotice)
      if (roamNoticeTimer.current) window.clearTimeout(roamNoticeTimer.current)
    }
  }, [refreshOverview])

  const myPhase = sceneState.timers[myAccount].phase
  useEffect(() => {
    const prev = prevPhaseRef.current
    if (prev !== myPhase && sceneState.audioMode !== 'mute' && !audio.settings.muted) {
      if (prev === 'focusing' && myPhase === 'resting') playStudyChime('rest')
      else if (prev === 'resting' && myPhase === 'idle') playStudyChime('done')
    }
    prevPhaseRef.current = myPhase
  }, [myPhase, sceneState.audioMode, audio.settings.muted])

  // 监听响应式视口与手机软键盘弹起智能避让
  useEffect(() => {
    const syncViewport = () => setIsMobileViewport(window.innerWidth <= 820)
    window.addEventListener('resize', syncViewport)
    const vv = window.visualViewport
    if (!vv) return () => window.removeEventListener('resize', syncViewport)
    let baseline = Math.max(window.innerHeight, vv.height)
    const check = () => {
      syncViewport()
      if (window.innerWidth > 820) {
        setKeyboardOpen(false)
        return
      }
      if (vv.height > baseline) baseline = vv.height
      setKeyboardOpen(baseline - vv.height > 125)
    }
    vv.addEventListener('resize', check)
    return () => {
      window.removeEventListener('resize', syncViewport)
      vv.removeEventListener('resize', check)
    }
  }, [])

  // 退出书房时释放屏幕常亮锁
  useEffect(() => {
    return () => {
      void wakeRef.current?.release().catch(() => {})
      wakeRef.current = null
    }
  }, [])

  async function toggleWakeLock() {
    const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }
    if (!nav.wakeLock) return
    if (wakeRef.current) {
      await wakeRef.current.release().catch(() => {})
      wakeRef.current = null
      setWakeLocked(false)
      return
    }
    try {
      wakeRef.current = await nav.wakeLock.request('screen')
      setWakeLocked(true)
    } catch {
      setWakeLocked(false)
    }
  }

  function handleAudioMode(mode: StudyAudioMode) {
    if (mode !== 'mute') audio.start()
    eventBus.emit('STUDY_AUDIO_MODE', { mode })
  }

  const handleSyncSnapshot = useCallback((snapshot: StudySnapshot) => {
    eventBus.emit('STUDY_SYNC_SNAPSHOT', snapshot)
  }, [])

  async function handleTimerCommand(payload: TimerCommandPayload) {
    if (timerBusy) return
    setTimerBusy(true)
    try {
      const res = await api<{
        today?: StudyRangeSummary
        snapshot?: StudySnapshot
      }>('/api/study/timer', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (res.today) setToday(res.today)
      if (res.snapshot) eventBus.emit('STUDY_SYNC_SNAPSHOT', res.snapshot)
      refreshOverview()
    } catch {
      // ignore transient error
    } finally {
      setTimerBusy(false)
    }
  }

  const handleTimerExpire = useCallback(() => {
    api<{ snapshot?: StudySnapshot }>('/api/study/timer', {
      method: 'POST',
      body: JSON.stringify({ action: 'settle' }),
    })
      .then((res) => {
        if (res.snapshot) eventBus.emit('STUDY_SYNC_SNAPSHOT', res.snapshot)
        refreshOverview()
      })
      .catch(() => {})
  }, [refreshOverview])

  const retryNeeded = ['taken-over', 'error'].includes(sceneState.connection.state)
  const canWakeLock = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const desktopCollapsed = !isMobileViewport && chatCollapsed
  const mobileShowChat = isMobileViewport && (mobileTab === 'chat' || keyboardOpen)
  const mobileShowTimer = isMobileViewport && !mobileShowChat

  return (
    <div
      className={`study-shell px-font${keyboardOpen ? ' is-keyboard-open' : ''}`}
      data-study-state={sceneState.connection.state}
      data-study-pose={localPose}
      data-my-phase={myPhase}
      data-mobile-tab={mobileShowChat ? 'chat' : 'timer'}
    >
      <header className="study-topbar">
        <div className="study-nav-btns">
          <button
            type="button"
            className="px-btn px-btn-sm"
            disabled={transitioning}
            onClick={() => eventBus.emit('TRAVEL_REQUEST', { from: 'study', to: 'island' })}
          >
            <PixelIcon name="back" size={16} />
            <span>回小岛</span>
          </button>
          <button
            type="button"
            className="px-btn px-btn-sm"
            disabled={transitioning}
            onClick={() => eventBus.emit('TRAVEL_REQUEST', { from: 'study', to: 'interior' })}
          >
            <span>下楼客厅</span>
          </button>
          <button
            type="button"
            className={`study-top-chip${localPose === 'seated' ? ' is-active' : ''}`}
            disabled={transitioning || decorating}
            onClick={() => eventBus.emit('STUDY_POSE_REQUEST', { action: localPose === 'seated' ? 'stand' : 'sit' })}
          >
            {localPose === 'seated' ? '起身走走' : '坐回书桌'}
          </button>
          {decorEnabled && (
            <button
              type="button"
              className={`study-top-chip${decorating ? ' is-active' : ''}`}
              disabled={transitioning || decorLoading}
              onClick={() => void openStudyDecorate()}
            >
              {decorating ? '退出装修' : decorLoading ? '打开中…' : '装修阁楼'}
            </button>
          )}
        </div>

        <div className="study-audio-group" role="group" aria-label="书房环境音切换">
          {([
            ['whitenoise', '白噪音'],
            ['melody', '伴读乐'],
            ['mute', '静音'],
          ] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`study-top-chip${sceneState.audioMode === mode ? ' is-active' : ''}`}
              onClick={() => handleAudioMode(mode)}
            >
              {label}
            </button>
          ))}
          {canWakeLock && (
            <button
              type="button"
              className={`study-top-chip${wakeLocked ? ' is-active' : ''}`}
              onClick={toggleWakeLock}
              title="保持手机屏幕常亮作桌面钟"
            >
              常亮
            </button>
          )}
        </div>
      </header>

      <div className="study-canvas-dock" aria-live="polite">
        {roamNotice && (
          <p className="study-roam-notice px-panel-dark" role="status">
            {roamNotice}
          </p>
        )}
        {isMobileViewport && !keyboardOpen && localPose === 'walking' && nearbyLabel && !transitioning && (
          <button
            type="button"
            className="study-interact-chip px-btn px-btn-accent px-btn-sm"
            onClick={() => eventBus.emit('INTERACT', {})}
          >
            <PixelIcon name="spark" size={16} />
            <span>{nearbyLabel}</span>
          </button>
        )}
      </div>

      {!decorating && (
        <aside className={`study-console${desktopCollapsed ? ' is-chat-collapsed' : ''}`}>
        {retryNeeded && (
          <div className="study-reconnect-bar px-panel-dark">
            <span>{sceneState.connection.message || '连接暂时断开'}</span>
            <button
              type="button"
              className="px-btn px-btn-accent px-btn-sm"
              onClick={() => eventBus.emit('STUDY_RECONNECT', {})}
            >
              重新入座
            </button>
          </div>
        )}

        {isMobileViewport && !keyboardOpen && (
          <nav className="study-mobile-tabs" role="tablist" aria-label="书房视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'timer'}
              className={`study-mobile-tab${mobileTab === 'timer' ? ' is-active' : ''}`}
              onClick={() => setMobileTab('timer')}
            >
              <PixelIcon name="clock" size={16} />
              <span>自习钟</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'chat'}
              className={`study-mobile-tab${mobileTab === 'chat' ? ' is-active' : ''}`}
              onClick={() => setMobileTab('chat')}
            >
              <PixelIcon name="chat" size={16} />
              <span>书房轻聊</span>
              {unreadChatCount > 0 && mobileTab !== 'chat' && (
                <span className="study-unread-badge">{unreadChatCount > 9 ? '9+' : unreadChatCount}</span>
              )}
            </button>
          </nav>
        )}

        {mobileShowChat && (
          <div className="study-mobile-mini-timer">
            {([myAccount, partnerAcc] as const).map((acc) => (
              <div key={acc} className="study-mini-seat">
                <CharacterPortrait character={acc} size={20} />
                <span className="study-mini-name">{names[acc]}</span>
                <StudyTimerReadout
                  timer={sceneState.timers[acc]}
                  serverOffsetMs={sceneState.serverOffsetMs}
                  className="study-mini-clock"
                />
              </div>
            ))}
          </div>
        )}

        <div className={`study-pomo-wrap${mobileShowChat ? ' is-mobile-hidden' : ''}`}>
          <StudyPomodoroBar
            myAccount={myAccount}
            names={names}
            members={sceneState.members}
            timers={sceneState.timers}
            today={today}
            recentGoals={recentGoals}
            serverOffsetMs={sceneState.serverOffsetMs}
            busy={timerBusy || transitioning}
            onCommand={handleTimerCommand}
            onTimerExpire={handleTimerExpire}
          />
        </div>

        <StudyChatPanel
          myAccount={myAccount}
          myPhase={myPhase}
          latestMessageId={sceneState.latestMessageId}
          collapsed={desktopCollapsed}
          mobileHidden={mobileShowTimer}
          onToggleCollapse={() => setChatCollapsed((v) => !v)}
          onUnreadChange={setUnreadChatCount}
          onSyncSnapshot={handleSyncSnapshot}
        />
        </aside>
      )}
    </div>
  )
}
