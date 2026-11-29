import { useEffect, useState } from 'react'
import { eventBus, type Phase, type SeasideState } from '../game/EventBus'
import type { SceneryRate } from '../seaside/clock'
import { CharacterPortrait } from './CharacterPortrait'
import { IslandControls } from './IslandControls'
import { PixelIcon, type PixelIconName } from './PixelIcon'

const PHASE_LABEL: Record<Phase, string> = {
  dawn: '晨光初醒',
  day: '海风晴朗',
  dusk: '日落温柔',
  night: '月光作伴',
}

const RATE_OPTIONS: ReadonlyArray<{ rate: SceneryRate; label: string }> = [
  { rate: 0, label: '定格' },
  { rate: 1, label: '1×' },
  { rate: 30, label: '30×' },
  { rate: 120, label: '120×' },
]

/** 海边像素界面：左上温柔陪伴牌、可折叠共享景色时钟与底部雕花橡木三动作栏。 */
export function SeasideControls({ transitioning }: { transitioning: boolean }) {
  const [state, setState] = useState<SeasideState | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [clockOpen, setClockOpen] = useState(false)

  useEffect(() => {
    const onState = (value: SeasideState) => setState(value)
    const onOpen = () => {
      setPanelOpen(true)
      setClockOpen(false)
    }
    const onClose = () => setPanelOpen(false)
    const onToggleClock = () => setClockOpen((open) => !open)
    eventBus.on('SEASIDE_STATE', onState)
    eventBus.on('PANEL_OPENED', onOpen)
    eventBus.on('PANEL_CLOSED', onClose)
    eventBus.on('SEASIDE_TOGGLE_CLOCK', onToggleClock)
    eventBus.emit('SEASIDE_REQUEST_STATE', {})
    return () => {
      eventBus.off('SEASIDE_STATE', onState)
      eventBus.off('PANEL_OPENED', onOpen)
      eventBus.off('PANEL_CLOSED', onClose)
      eventBus.off('SEASIDE_TOGGLE_CLOCK', onToggleClock)
      eventBus.emit('MOVE_INPUT', { x: 0, y: 0 })
    }
  }, [])

  if (panelOpen) return null

  const phase: Phase = state?.clock.phase ?? 'night'
  const connection = state?.connection.state ?? 'joining'
  const together = connection === 'connected' && (state?.members.length ?? 0) === 2
  const disabled = transitioning || connection !== 'connected' || !!state?.connection.pending
  const leaning = state?.pose === 'leaning'
  const mutualLean = together && leaning && state?.companion?.pose === 'leaning'
  const seated = state?.pose === 'seated' || leaning
  const canLean = seated && !!state?.companion && state.companion.pose !== 'standing'
  const rate: SceneryRate = state?.clock.rate ?? 1
  const followingReal = state?.clock.followingReal ?? true

  const statusLine =
    state?.notice ||
    (connection === 'connected'
      ? together
        ? mutualLean
          ? '肩并着肩，把心事交给海风。'
          : leaning
            ? '靠一会儿，听海浪慢慢拍岸。'
            : state?.companion?.pose === 'standing'
              ? `${state.companion.display}在海边吹风`
              : '两个人，一片海，一盏暖灯。'
        : '暖灯亮着，身旁的位置留给你。'
      : connection === 'joining'
        ? '沿着沙滩走向海边…'
        : connection === 'taken-over'
          ? '此页座位已结束'
          : connection === 'expired'
            ? '登录已过期'
            : connection === 'reconnecting'
              ? '正在重新连上海边…'
              : state?.connection.message ?? '海边暂时没连上')

  const beaconClass =
    connection !== 'connected'
      ? 'shore-beacon shore-beacon-warn'
      : together
        ? 'shore-beacon shore-beacon-warm'
        : 'shore-beacon shore-beacon-calm'

  const rateBadge = rate === 0 ? '已定格' : rate !== 1 ? `${rate}×` : !followingReal ? '同景' : null

  return (
    <div
      className="seaside-ui px-font"
      data-phase={phase}
      data-seaside-pose={state?.pose}
      data-scenery-time={state?.clock.time}
      data-room-state={connection}
      data-room-members={state?.members.map((m) => `${m.account}:${m.seat}:${m.pose}`).join(',')}
      data-scenery-virtual-ms={state?.clock.virtualMs}
    >
      <div className="shore-top-left">
        <div className="shore-status-card px-panel-dark" role="status">
          <span className={beaconClass} aria-hidden="true" />
          {connection === 'connected' && state && state.members.length > 0 && (
            <span className="shore-avatars">
              {state.members.map((m) => (
                <CharacterPortrait key={m.account} character={m.sprite} size={22} />
              ))}
            </span>
          )}
          <span className="shore-status-text">{statusLine}</span>
          {(connection === 'error' || connection === 'taken-over' || connection === 'reconnecting') && (
            <button
              type="button"
              className="shore-mini-retry px-btn"
              disabled={transitioning}
              onClick={() => eventBus.emit('SEASIDE_RECONNECT', {})}
            >
              重连
            </button>
          )}
          {connection === 'expired' && (
            <button
              type="button"
              className="shore-mini-retry px-btn"
              disabled={transitioning}
              onClick={() => eventBus.emit('SESSION_EXPIRED', {})}
            >
              重登
            </button>
          )}
        </div>
      </div>

      {state?.pose === 'standing' && connection === 'connected' && !transitioning && <IslandControls />}

      <div className="shore-bottom">
        {clockOpen && (
          <div className="shore-clock-bar px-panel-dark" role="group" aria-label="共享景色时间">
            <span className="shore-clock-title">景色流速</span>
            <div className="shore-clock-chips">
              {RATE_OPTIONS.map((opt) => {
                const active = rate === opt.rate && (opt.rate !== 1 || followingReal)
                return (
                  <button
                    key={opt.rate}
                    type="button"
                    className={`shore-clock-chip${active ? ' is-active' : ''}`}
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => eventBus.emit('SEASIDE_CLOCK_REQUEST', { action: 'rate', rate: opt.rate })}
                  >
                    {opt.label}
                  </button>
                )
              })}
              <button
                type="button"
                className={`shore-clock-chip shore-clock-reset${!followingReal ? ' is-highlight' : ''}`}
                disabled={disabled || followingReal}
                onClick={() => eventBus.emit('SEASIDE_CLOCK_REQUEST', { action: 'reset' })}
              >
                此刻
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          className={`shore-moment px-panel-dark${clockOpen ? ' is-open' : ''}`}
          aria-expanded={clockOpen}
          title="点击调整共享海面日出日落时间"
          onClick={() => setClockOpen((open) => !open)}
        >
          <PixelIcon name={phase as PixelIconName} size={16} />
          <span>{PHASE_LABEL[phase]}</span>
          <span className="shore-dot">·</span>
          <span className="shore-time-value">{state?.clock.time ?? '--:--'}</span>
          {rateBadge && <span className="shore-rate-tag">{rateBadge}</span>}
          <span className="shore-caret" aria-hidden="true">
            {clockOpen ? '▾' : '▴'}
          </span>
        </button>

        <section className="shore-controls px-panel-compact" aria-label="看海动作">
          <div className="shore-main-actions">
            <button
              type="button"
              className="px-btn shore-btn"
              disabled={transitioning}
              onClick={() => eventBus.emit('TRAVEL_REQUEST', { from: 'seaside', to: 'island' })}
            >
              <PixelIcon name="back" size={16} />
              <span className="shore-label-wide">回小岛</span>
              <span className="shore-label-short">回岛</span>
            </button>

            <button
              type="button"
              className="px-btn shore-btn"
              disabled={disabled || state?.pose === 'arriving'}
              onClick={() => eventBus.emit('SEASIDE_ACTION', { action: seated ? 'stand' : 'sit' })}
            >
              <PixelIcon name="sofa" size={16} />
              <span className="shore-label-wide">
                {state?.pose === 'arriving' ? '入座中' : seated ? '起身' : '坐下看海'}
              </span>
              <span className="shore-label-short">
                {state?.pose === 'arriving' ? '入座' : seated ? '起身' : '坐下'}
              </span>
            </button>

            <button
              type="button"
              className={`px-btn shore-btn${leaning ? ' px-btn-accent' : ''}`}
              disabled={disabled || !canLean}
              aria-pressed={leaning}
              title={!canLean ? '两个人都坐下后就能靠一会儿' : undefined}
              onClick={() => eventBus.emit('SEASIDE_ACTION', { action: leaning ? 'unlean' : 'lean' })}
            >
              <PixelIcon name="heart" size={16} />
              <span>{leaning ? '坐好' : '靠一会'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
