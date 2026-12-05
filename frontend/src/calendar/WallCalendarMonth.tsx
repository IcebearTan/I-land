import { PixelIcon } from '../components/PixelIcon'
import { dateParts, isChristmasDay, isWeekend, nextChristmasKey, occursOn, shiftMonth, validDate } from './dates'
import { themeVars, type Holiday } from './design'
import { HolidayIcon } from './HolidayIcon'
import { fileUrl, type MemoryRecord } from './memories'

const EN_MONTHS = [
  '', 'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
] as const

interface WallCalendarMonthProps {
  month: string
  today: string
  selectedDay: string
  cells: string[]
  items: Holiday[]
  monthMemories: MemoryRecord[]
  memoriesError: string
  winterMode: boolean
  anniv180Day: string | null
  onChangeMonth: (nextMonth: string) => void
  onSelectDay: (dayKey: string) => void
  onRetryMemories: () => void
}

/** 实体像素壁挂月历纸页：顶部装订横杆与金属环 + 季节月眉色带 + 连体网格 + 叠纸底边。 */
export function WallCalendarMonth({
  month,
  today,
  selectedDay,
  cells,
  items,
  monthMemories,
  memoriesError,
  winterMode,
  anniv180Day,
  onChangeMonth,
  onSelectDay,
  onRetryMemories,
}: WallCalendarMonthProps) {
  const [year, monthNumber] = dateParts(month)
  const monthPrefix = month.slice(0, 7)
  const monthItems = items.filter((item) =>
    cells.some((key) => key.slice(0, 7) === monthPrefix && occursOn(item, key)),
  )
  const monthMemoryCount = monthMemories.filter((m) => m.date.slice(0, 7) === monthPrefix).length
  const targetChristmas = nextChristmasKey(today)

  return (
    <section
      className={`wall-calendar ${winterMode ? 'wall-calendar--winter' : ''}`}
      aria-label="实体月历挂历"
    >
      {/* 顶部橡木挂杆与 7 枚金属活页环 */}
      <div className="wall-binder" aria-hidden="true">
        <div className="wall-binder-bar" />
        <div className="wall-binder-rings">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="wall-ring">
              <i className="wall-ring-hoop" />
              <i className="wall-ring-hole" />
            </span>
          ))}
        </div>
      </div>

      {/* 挂历纸页主体 */}
      <div className="wall-sheet">
        {/* 季节印制月眉色带 */}
        <header className="wall-month-banner">
          <div className="wall-month-identity">
            <span className="wall-month-emblem" aria-hidden="true">
              <PixelIcon name={winterMode ? 'holly' : 'calendar'} size={24} />
            </span>
            <div className="wall-month-title">
              <span className="wall-month-eyebrow num">{year} · {EN_MONTHS[monthNumber]}</span>
              <h3>
                <span className="num">{monthNumber}</span> 月
                <small>{monthItems.length} 个纪念日 · {monthMemoryCount} 条记忆</small>
              </h3>
            </div>
          </div>

          <div className="wall-month-controls">
            {anniv180Day && (
              <button
                type="button"
                className="wall-banner-anniv180"
                onClick={() => onSelectDay(anniv180Day)}
                title={`翻到相伴第 180 天纪念日 (${anniv180Day})`}
              >
                <PixelIcon name="cake" size={16} />
                <span>180天</span>
              </button>
            )}
            {winterMode && (
              <button
                type="button"
                className="wall-banner-xmas"
                onClick={() => onSelectDay(targetChristmas)}
                title="翻到圣诞节 12 月 25 日"
              >
                <PixelIcon name="christmas-tree" size={16} />
                <span>圣诞节</span>
              </button>
            )}
            <div className="month-nav">
              <button
                type="button"
                aria-label="上个月"
                disabled={month <= '1900-01-01'}
                onClick={() => onChangeMonth(shiftMonth(month, -1))}
              >
                ‹
              </button>
              <button type="button" onClick={() => onSelectDay(today)}>
                今天
              </button>
              <button
                type="button"
                aria-label="下个月"
                disabled={month >= '2199-12-01'}
                onClick={() => onChangeMonth(shiftMonth(month, 1))}
              >
                ›
              </button>
            </div>
          </div>
        </header>

        {/* 连体印制月历表 */}
        <div className="calendar-grid-scroll" role="region" aria-label="月份日期表，窄屏可左右滑动" tabIndex={0}>
          <div className="calendar-week" aria-hidden="true">
            {['一', '二', '三', '四', '五', '六', '日'].map((day, index) => (
              <span key={day} className={index >= 5 ? 'calendar-week--weekend' : ''}>
                周{day}
              </span>
            ))}
          </div>

          <div className="calendar-grid">
            {cells.map((key) => {
              const [cellY, cellM, cellD] = dateParts(key)
              const events = items.filter((item) => occursOn(item, key))
              const inMonth = key.slice(0, 7) === monthPrefix
              const dayMemories = monthMemories.filter((item) => item.date === key)
              const cover = dayMemories.find((item) => item.attachments.length > 0)
              const weekend = isWeekend(key)
              const isXmas = isChristmasDay(key)
              const isAnniv180 = Boolean(anniv180Day && key === anniv180Day)
              const inXmasTrail = winterMode && inMonth && key > today && key < targetChristmas && key.slice(5, 7) === '12'
              const primaryLabel = events[0]?.name ?? (isAnniv180 ? '180天纪念日' : isXmas && winterMode ? '圣诞节' : '')

              return (
                <button
                  type="button"
                  key={key}
                  className={[
                    'calendar-day',
                    !inMonth && 'calendar-day--outside',
                    weekend && 'calendar-day--weekend',
                    key === today && 'calendar-day--today',
                    isAnniv180 && 'calendar-day--anniv180',
                    key === selectedDay && 'calendar-day--selected',
                    isXmas && winterMode && 'calendar-day--christmas',
                    inXmasTrail && 'calendar-day--xmas-trail',
                  ].filter(Boolean).join(' ')}
                  disabled={!validDate(key)}
                  aria-pressed={key === selectedDay}
                  aria-current={key === today ? 'date' : undefined}
                  aria-label={`${cellY}年${cellM}月${cellD}日${isAnniv180 ? '，相伴180天纪念日' : ''}${isXmas ? '，圣诞节' : ''}${events.length ? '，' + events.map((item) => item.name).join('、') : ''}${dayMemories.length ? `，${dayMemories.length} 条记忆` : ''}`}
                  onClick={() => onSelectDay(key)}
                >
                  <span className="day-head-row">
                    <span className="day-number num">{cellD}</span>
                    <span className="day-head-badges">
                      {isAnniv180 && (
                        <span className="day-anniv180-stamp" title="相伴 180 天纪念日">
                          <PixelIcon name="cake" size={16} />
                        </span>
                      )}
                      {key === today && <span className="day-today-tag">今</span>}
                      {key !== today && !isAnniv180 && isXmas && winterMode && (
                        <span className="day-xmas-stamp" title="圣诞节">
                          <PixelIcon name="christmas-tree" size={16} />
                        </span>
                      )}
                      {key !== today && !isAnniv180 && inXmasTrail && !events.length && !dayMemories.length && (
                        <span className="day-snow-dot" aria-hidden="true" />
                      )}
                    </span>
                  </span>

                  <span className="day-stickers">
                    {cover && (
                      <span className="day-memory-sticker" title="这一天的照片记忆">
                        <img src={fileUrl(cover.attachments[0], 'thumb')} alt="" loading="lazy" />
                      </span>
                    )}
                    {dayMemories.length > 0 && (
                      <span className="day-memory-count num" title={`${dayMemories.length} 条记忆`}>
                        {dayMemories.length}
                      </span>
                    )}
                    {events.slice(0, cover ? 1 : 2).map((item) => (
                      <span key={item.id} className="day-sticker" style={themeVars(item.color)} title={item.name}>
                        <HolidayIcon icon={item.icon} size={14} />
                      </span>
                    ))}
                    {events.length > (cover ? 1 : 2) && <small>+{events.length - (cover ? 1 : 2)}</small>}
                  </span>

                  {primaryLabel && (
                    <span className={`day-event-name ${!events[0] && isAnniv180 ? 'day-event-name--anniv180' : !events[0] && isXmas ? 'day-event-name--christmas' : ''}`}>
                      {primaryLabel}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {memoriesError && (
          <div className="calendar-error wall-sheet-error" role="alert">
            <span>{memoriesError}</span>
            <button type="button" className="text-button" onClick={onRetryMemories}>重新读取</button>
          </div>
        )}

        <footer className="calendar-legend">
          <span className="legend-item"><i className="legend-swatch legend-swatch--today" />今天</span>
          {anniv180Day && (
            <span className="legend-item"><PixelIcon name="cake" size={16} />{anniv180Day.slice(5).replace('-', '/')} 180天纪念日</span>
          )}
          {winterMode && (
            <span className="legend-item"><PixelIcon name="christmas-tree" size={16} />12/25 圣诞节</span>
          )}
          <span className="legend-item"><i className="legend-swatch legend-swatch--photo" />照片与数字 = 当日记忆</span>
          <span className="legend-item legend-tip">点击任意一天，右侧翻开手账</span>
        </footer>

        {/* 实体挂历右下翻页折角 */}
        <span className="wall-page-fold" aria-hidden="true" />
      </div>

      {/* 底部多页纸叠厚度 */}
      <div className="wall-sheet-stack" aria-hidden="true">
        <span className="wall-stack-layer wall-stack-layer--1" />
        <span className="wall-stack-layer wall-stack-layer--2" />
      </div>
    </section>
  )
}
