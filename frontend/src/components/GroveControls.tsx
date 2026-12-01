import { useEffect, useState } from 'react'
import { eventBus, type Phase } from '../game/EventBus'
import type { GroveState } from '../grove/types'
import { CharacterPortrait } from './CharacterPortrait'
import { IslandControls } from './IslandControls'
import { PixelIcon, type PixelIconName } from './PixelIcon'

const PHASE_LABEL: Record<Phase, string> = {
  dawn: '晨露林间',
  day: '浓荫微风',
  dusk: '斜阳斑驳',
  night: '树影流萤',
}

/** 《古树荫下》克制像素控制栏：左上陪伴态、顶部时刻牌与底部雕花橡木三动作栏。 */
export function GroveControls({ transitioning }: { transitioning: boolean }) {
  const [state, setState] = useState<GroveState | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => {
    const onState = (value: GroveState) => setState(value)
    const onOpen = () => setPanelOpen(true)
    const onClose = () => setPanelOpen(false)
    eventBus.on('GROVE_STATE', onState)
    eventBus.on('PANEL_OPENED', onOpen)
    eventBus.on('PANEL_CLOSED', onClose)
    eventBus.emit('GROVE_REQUEST_STATE', {})
    return () => {
      eventBus.off('GROVE_STATE', onState)
      eventBus.off('PANEL_OPENED', onOpen)
      eventBus.off('PANEL_CLOSED', onClose)
      eventBus.emit('MOVE_INPUT', { x: 0, y: 0 })
    }
  }, [])

  if (panelOpen) return null

  const phase: Phase = state?.phase ?? 'day'
  const connection = state?.connection.state ?? 'joining'
  const together = connection === 'connected' && (state?.members.length ?? 0) === 2
  const disabled = transitioning || connection !== 'connected' || !!state?.connection.pending
  const leaning = state?.pose === 'leaning'
  const mutualLean = together && leaning && state?.companion?.pose === 'leaning'
  const seated = state?.pose === 'seated' || leaning
  const canLean = seated && !!state?.companion && state.companion.pose !== 'standing'

  const statusLine =
    state?.notice ||
    (connection === 'connected'
      ? together
        ? mutualLean
          ? '树荫轻轻晃着，靠在一起听风声。'
          : leaning
            ? '微微靠过来，让树影慢慢流动。'
            : state?.companion?.pose === 'standing'
              ? `${state.companion.display}在树荫草地上散步`
              : '并肩坐在古树根下，清风刚刚好。'
        : '百年古树的浓荫下，留着身旁的凉垫。'
      : connection === 'joining'
        ? '踩着步石走进古树荫下…'
        : connection === 'taken-over'
          ? '此页位置已结束'
          : connection === 'expired'
            ? '登录已过期'
            : connection === 'reconnecting'
              ? '正在重新连上树荫…'
              : state?.connection.message ?? '古树荫下暂时没连上')

  const beaconClass =
    connection !== 'connected'
      ? 'grove-beacon grove-beacon-warn'
      : together
        ? 'grove-beacon grove-beacon-warm'
        : 'grove-beacon grove-beacon-calm'

  return (
    <div
      className="grove-ui px-font"
      data-phase={phase}
      data-grove-pose={state?.pose}
      data-room-state={connection}
      data-room-members={state?.members.map((m) => `${m.account}:${m.seat}:${m.pose}`).join(',')}
    >
      <div className="grove-top-left">
        <div className="grove-status-card px-panel-dark" role="status">
          <span className={beaconClass} aria-hidden="true" />
          {connection === 'connected' && state && state.members.length > 0 && (
            <span className="grove-avatars">
              {state.members.map((m) => (
                <CharacterPortrait key={m.account} character={m.sprite} outfit={m.outfit} size={22} />
              ))}
            </span>
          )}
          <span className="grove-status-text">{statusLine}</span>
          {(connection === 'error' || connection === 'taken-over' || connection === 'reconnecting') && (
            <button
              type="button"
              className="grove-mini-retry px-btn"
              disabled={transitioning}
              onClick={() => eventBus.emit('GROVE_RECONNECT', {})}
            >
              重连
            </button>
          )}
          {connection === 'expired' && (
            <button
              type="button"
              className="grove-mini-retry px-btn"
              disabled={transitioning}
              onClick={() => eventBus.emit('SESSION_EXPIRED', {})}
            >
              重登
            </button>
          )}
        </div>
      </div>

      {state?.pose === 'standing' && connection === 'connected' && !transitioning && <IslandControls />}

      <div className="grove-bottom">
        <div className="grove-moment px-panel-dark" aria-label="古树荫下时段">
          <PixelIcon name={phase as PixelIconName} size={16} />
          <span>{PHASE_LABEL[phase]}</span>
          <span className="grove-dot">·</span>
          <span className="grove-time-value">{state?.time ?? '--:--'}</span>
        </div>

        <section className="grove-controls px-panel-compact" aria-label="古树乘凉动作">
          <div className="grove-main-actions">
            <button
              type="button"
              className="px-btn grove-btn"
              disabled={transitioning}
              onClick={() => eventBus.emit('TRAVEL_REQUEST', { from: 'grove', to: 'island' })}
            >
              <PixelIcon name="back" size={16} />
              <span className="grove-label-wide">回小岛</span>
              <span className="grove-label-short">回岛</span>
            </button>

            <button
              type="button"
              className="px-btn grove-btn"
              disabled={disabled || state?.pose === 'arriving'}
              onClick={() => eventBus.emit('GROVE_ACTION', { action: seated ? 'stand' : 'sit' })}
            >
              <PixelIcon name="sofa" size={16} />
              <span className="grove-label-wide">{seated ? '起身走走' : '树下坐下'}</span>
              <span className="grove-label-short">{seated ? '起身' : '坐下'}</span>
            </button>

            <button
              type="button"
              className={`px-btn grove-btn${leaning ? ' px-btn-accent' : ''}`}
              disabled={disabled || !canLean}
              aria-pressed={leaning}
              title={!canLean ? '两个人都坐下后就能轻靠一会儿' : undefined}
              onClick={() => eventBus.emit('GROVE_ACTION', { action: leaning ? 'unlean' : 'lean' })}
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
