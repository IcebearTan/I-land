import { PixelIcon } from '../components/PixelIcon'
import { dateParts, daysBetween, nextOccurrence, validDate } from './dates'
import { themeVars, REPEATS, type HolidayDraft } from './design'
import { HolidayIcon } from './HolidayIcon'

const MONTH_SHORT = ['', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const

interface CountdownCardProps {
  holiday: HolidayDraft
  today: string
  compact?: boolean
  christmasSpecial?: boolean
  onJumpDate?: (dateKey: string) => void
}

/** 实体像素撕页日历倒数卡（挂孔 + 顶部月眉色带 + 48px 翻页大字 + 锯齿底边）。 */
export function CountdownCard({
  holiday,
  today,
  compact = false,
  christmasSpecial = false,
  onJumpDate,
}: CountdownCardProps) {
  const next = nextOccurrence(holiday, today)
  const targetDate = next ?? holiday.date
  const days = daysBetween(today, targetDate)
  const valid = validDate(holiday.date) && Number.isFinite(days)
  const [targetY, targetM, targetD] = valid ? dateParts(targetDate) : [0, 0, 0]
  const isChristmas = christmasSpecial || holiday.style === 'christmas'

  const caption = christmasSpecial
    ? valid && days === 0
      ? '壁炉正暖、雪落窗前，祝我们圣诞快乐。'
      : days <= 7
        ? '彩灯挂满屋檐，圣诞铃声已经很近啦。'
        : '把冬天的期待折进日历，一页页靠近圣诞夜。'
    : valid && days === 0
      ? '把今天，过成值得收藏的一页。'
      : valid && days < 0
        ? '日子过去了，记忆一直在。'
        : '把期待，慢慢写进日子里。'

  return (
    <div
      className={`countdown-card tearoff-card countdown-card--${holiday.style} ${isChristmas ? 'tearoff-card--christmas' : ''} ${compact ? 'countdown-card--compact' : ''}`}
      style={themeVars(holiday.color)}
    >
      {!compact && (
        <div className="tearoff-header">
          <span className="tearoff-holes" aria-hidden="true">
            <i /><i />
          </span>
          <span className="tearoff-header-label">
            {isChristmas ? (
              <><PixelIcon name="holly" size={16} /><span>{christmasSpecial ? '冬日限定 · 圣诞倒计时' : '圣诞特别日'}</span></>
            ) : (
              <>
                <HolidayIcon icon={holiday.icon} size={16} />
                <span>{holiday.pinned ? '岛上置顶期待' : '我们的约定'}</span>
              </>
            )}
          </span>
          <span className="tearoff-month-chip num">
            {valid ? `${MONTH_SHORT[targetM]} ${targetD}` : 'DATE'}
          </span>
        </div>
      )}

      <div className="tearoff-body">
        <div className="countdown-decor" aria-hidden="true">
          <HolidayIcon icon={holiday.icon} size={compact ? 48 : 80} />
        </div>

        {compact && (
          <div className="countdown-top">
            <span className="holiday-stamp"><HolidayIcon icon={holiday.icon} size={16} /></span>
            <span>{holiday.pinned ? '特别期待' : '我们的小日子'}</span>
            <span className="countdown-spark" aria-hidden="true"><PixelIcon name="sparkles" size={16} /></span>
          </div>
        )}

        <div className="tearoff-title-row">
          {!compact && (
            <span className="holiday-stamp">
              <HolidayIcon icon={holiday.icon} size={24} />
            </span>
          )}
          <div className="tearoff-title-copy">
            <h3>{holiday.name || '给这一天起个名字'}</h3>
            {!compact && valid && (
              <span className="tearoff-target-sub num">
                {targetY}.{String(targetM).padStart(2, '0')}.{String(targetD).padStart(2, '0')} · {REPEATS[holiday.repeat]}
              </span>
            )}
          </div>
        </div>

        <div className="countdown-number">
          {valid && days === 0 ? (
            <strong className="countdown-today">{christmasSpecial ? '圣诞快乐 · 就是今天' : '就是今天'}</strong>
          ) : (
            <>
              <span>{valid && days < 0 ? '已经过去' : '距离还有'}</span>
              <strong className="num">{valid ? Math.abs(days) : '—'}</strong>
              <span>天</span>
            </>
          )}
        </div>

        {!compact && <p className="countdown-caption">{caption}</p>}

        <div className="countdown-footer">
          {onJumpDate && valid ? (
            <button type="button" className="tearoff-jump" onClick={() => onJumpDate(targetDate)}>
              <PixelIcon name="pin" size={16} />
              <span>翻到 {targetM} 月 {targetD} 日</span>
            </button>
          ) : (
            <time className="num">{targetDate || '选择一个日期'}</time>
          )}
          <span className="tearoff-footer-tag">
            {isChristmas ? <PixelIcon name="bell" size={16} /> : <PixelIcon name="sparkles" size={16} />}
            <span>{christmasSpecial ? '圣诞特装页' : REPEATS[holiday.repeat]}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
