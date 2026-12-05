import { useState } from 'react'
import { PixelIcon } from '../components/PixelIcon'
import { CountdownCard } from './CountdownCard'
import { dateParts, daysBetween, isChristmasDay, nextChristmasKey, nextOccurrence, weekdayLabel } from './dates'
import { REPEATS, themeVars, type Holiday, type HolidayDraft } from './design'
import { HolidayIcon } from './HolidayIcon'
import { MemoryCards } from './MemoryCards'
import { memoryTitle, type MemoryRecord } from './memories'

interface CalendarSideJournalProps {
  today: string
  selectedDay: string
  winterMode: boolean
  anniv180Day: string | null
  countdownMode: 'christmas' | 'holiday'
  onCountdownMode: (mode: 'christmas' | 'holiday') => void
  highlighted: Holiday | undefined
  upcoming: Array<{ item: Holiday; next: string }>
  allItems: Holiday[]
  selectedItems: Holiday[]
  selectedMemories: MemoryRecord[]
  busy: boolean
  memoryBusy: boolean
  deleteId: number | null
  deletingMemory: MemoryRecord | null
  actionError: string
  onSelectDay: (dayKey: string) => void
  onFocusHoliday: (holidayId: number) => void
  onStartEditHoliday: (holiday?: Holiday) => void
  onDeleteHolidayPrompt: (id: number | null) => void
  onDeleteHolidayConfirm: (id: number) => void
  onStartEditMemory: (memory?: MemoryRecord) => void
  onDeleteMemoryPrompt: (memory: MemoryRecord | null) => void
  onDeleteMemoryConfirm: (memory: MemoryRecord) => void
  onOpenPhoto: (memory: MemoryRecord, index: number) => void
}

function formatRelativeDay(today: string, selectedDay: string): string {
  const diff = daysBetween(today, selectedDay)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === -1) return '昨天'
  return diff > 0 ? `${diff} 天后` : `${Math.abs(diff)} 天前`
}

/** 右侧双层手账联动栏：上方「实体撕页倒数牌（含圣诞倒计时切换）」+ 下方「选中日手账本页」。 */
export function CalendarSideJournal({
  today,
  selectedDay,
  winterMode,
  anniv180Day,
  countdownMode,
  onCountdownMode,
  highlighted,
  upcoming,
  allItems,
  selectedItems,
  selectedMemories,
  busy,
  memoryBusy,
  deleteId,
  deletingMemory,
  actionError,
  onSelectDay,
  onFocusHoliday,
  onStartEditHoliday,
  onDeleteHolidayPrompt,
  onDeleteHolidayConfirm,
  onStartEditMemory,
  onDeleteMemoryPrompt,
  onDeleteMemoryConfirm,
  onOpenPhoto,
}: CalendarSideJournalProps) {
  const [showUpcoming, setShowUpcoming] = useState(false)
  const [y, m, d] = dateParts(selectedDay)
  const xmasDate = nextChristmasKey(today)
  const christmasDraft: HolidayDraft = {
    name: '我们的圣诞节',
    date: xmasDate,
    repeat: 'yearly',
    note: '',
    icon: 'christmas-tree',
    color: 'christmas',
    style: 'christmas',
    pinned: true,
  }
  const showingChristmas = winterMode && countdownMode === 'christmas'

  return (
    <aside className="calendar-side-journal" aria-label="倒数撕页与当日手账">
      {/* 1. 上区：实体撕页倒数牌 */}
      <section className="journal-countdown-zone">
        {winterMode && (
          <div className="countdown-mode-tabs" role="tablist" aria-label="倒数页切换">
            <button
              type="button"
              role="tab"
              aria-selected={showingChristmas}
              className={`countdown-mode-tab ${showingChristmas ? 'is-active is-christmas' : ''}`}
              onClick={() => onCountdownMode('christmas')}
            >
              <PixelIcon name="christmas-tree" size={16} />
              <span>圣诞倒计时</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!showingChristmas}
              className={`countdown-mode-tab ${!showingChristmas ? 'is-active' : ''}`}
              onClick={() => onCountdownMode('holiday')}
            >
              <PixelIcon name="heart" size={16} />
              <span>我们的期待</span>
            </button>
          </div>
        )}

        {showingChristmas ? (
          <CountdownCard
            holiday={christmasDraft}
            today={today}
            christmasSpecial
            onJumpDate={(dateKey) => onSelectDay(dateKey)}
          />
        ) : highlighted ? (
          <>
            <CountdownCard
              holiday={highlighted}
              today={today}
              onJumpDate={(dateKey) => onSelectDay(dateKey)}
            />
            <div className="tearoff-actions-row">
              <button
                type="button"
                className="text-button"
                onClick={() => onStartEditHoliday(highlighted)}
              >
                调整这张倒数卡
              </button>
              {(upcoming.length > 0 || allItems.length > 0) && (
                <button
                  type="button"
                  className="text-button"
                  aria-expanded={showUpcoming}
                  onClick={() => setShowUpcoming((v) => !v)}
                >
                  {showUpcoming ? '收起约定清单' : `全部约定 (${allItems.length})`}
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="countdown-empty">
            <HolidayIcon icon="sparkles" size={32} />
            <h4>把期待放在这里</h4>
            <p>添一个节日，撕页日历就会为你们倒数。</p>
            <button type="button" className="cal-secondary" onClick={() => onStartEditHoliday()}>
              添加第一个节日
            </button>
          </div>
        )}

        {showingChristmas && (upcoming.length > 0 || allItems.length > 0) && (
          <div className="tearoff-actions-row">
            <span className="tearoff-hint-meta">共 {allItems.length} 个自建纪念日</span>
            <button
              type="button"
              className="text-button"
              aria-expanded={showUpcoming}
              onClick={() => setShowUpcoming((v) => !v)}
            >
              {showUpcoming ? '收起约定清单' : '展开全部约定'}
            </button>
          </div>
        )}

        {showUpcoming && (
          <div className="upcoming-drawer">
            {upcoming.length > 0 && (
              <div className="upcoming-list">
                {upcoming.slice(0, 8).map(({ item, next }) => (
                  <button
                    type="button"
                    key={item.id}
                    className="upcoming-item"
                    style={themeVars(item.color)}
                    onClick={() => {
                      onSelectDay(next)
                      onFocusHoliday(item.id)
                      onCountdownMode('holiday')
                    }}
                  >
                    <span className="event-icon"><HolidayIcon icon={item.icon} size={18} /></span>
                    <span>
                      <strong>{item.name}</strong>
                      <small className="num">{next}{item.pinned ? ' · 置顶' : ''}</small>
                    </span>
                    <b className="num">
                      {daysBetween(today, next) === 0 ? '今天' : `${daysBetween(today, next)} 天`}
                    </b>
                  </button>
                ))}
              </div>
            )}
            {allItems.length > upcoming.length && (
              <div className="all-holidays">
                <h4>历史纪念日 · {allItems.length}</h4>
                {allItems.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className="text-button"
                    onClick={() => {
                      const day = nextOccurrence(item, today) ?? item.date
                      onSelectDay(day)
                      onFocusHoliday(item.id)
                      onCountdownMode('holiday')
                    }}
                  >
                    <span>{item.name}</span>
                    <span>{REPEATS[item.repeat]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. 下区：选中日手账本页（点击左侧日期即时翻页联动） */}
      <section className="day-journal-page" aria-label="当日手账详情">
        <header className="day-journal-head">
          <div className="day-journal-date">
            <span className="day-journal-num num">{d}</span>
            <div>
              <h4 className="num">{y} 年 {m} 月 {d} 日</h4>
              <span className="day-journal-sub">
                {weekdayLabel(selectedDay)} · {formatRelativeDay(today, selectedDay)}
              </span>
            </div>
          </div>
          <div className="day-detail-entry">
            <button type="button" className="cal-primary day-entry-btn" onClick={() => onStartEditMemory()}>
              <span>＋ 写记忆</span>
            </button>
            <button type="button" className="cal-secondary day-entry-btn" onClick={() => onStartEditHoliday()}>
              <span>＋ 记节日</span>
            </button>
          </div>
        </header>

        {anniv180Day && selectedDay === anniv180Day && (
          <div className="day-anniv180-note">
            <PixelIcon name="cake" size={16} />
            <span>相伴第 180 天纪念日 · 半载初雪，谢谢你一路同行，愿往后每个季节都有彼此。</span>
          </div>
        )}

        {isChristmasDay(selectedDay) && winterMode && (
          <div className="day-christmas-note">
            <PixelIcon name="holly" size={16} />
            <span>圣诞节 · 愿壁炉火光、初雪和礼物都刚好落在这一天。</span>
          </div>
        )}

        {actionError && <p className="form-error" role="alert">{actionError}</p>}

        {deletingMemory && (
          <div className="delete-confirm" role="alert">
            <p>删除「{memoryTitle(deletingMemory)}」？它会进「最近删除」，30 天内都能找回，照片不会被清掉。</p>
            <button type="button" className="cal-secondary" disabled={memoryBusy} onClick={() => onDeleteMemoryPrompt(null)}>保留</button>
            <button type="button" className="cal-danger" disabled={memoryBusy} onClick={() => onDeleteMemoryConfirm(deletingMemory)}>
              {memoryBusy ? '正在删除…' : '确认删除'}
            </button>
          </div>
        )}

        <div className="day-journal-section-label">
          <PixelIcon name="camera" size={16} />
          <span>这一天的记忆 ({selectedMemories.length})</span>
        </div>

        {selectedMemories.length > 0 ? (
          <MemoryCards
            memories={selectedMemories}
            busy={memoryBusy}
            onEdit={(memory) => onStartEditMemory(memory)}
            onDelete={(memory) => onDeleteMemoryPrompt(memory)}
            onOpenPhoto={onOpenPhoto}
          />
        ) : (
          <p className="day-memory-empty">这一天还空着，拍下的照片或路过的心情都可以贴进来。</p>
        )}

        <div className="day-journal-section-label">
          <PixelIcon name="heart" size={16} />
          <span>这一天的纪念日 ({selectedItems.length})</span>
        </div>

        {!selectedItems.length ? (
          <p className="day-empty">这一天还没有特别约定，点右上「＋ 记节日」把它标在挂历上。</p>
        ) : (
          selectedItems.map((item) => (
            <article className="day-event" key={item.id} style={themeVars(item.color)}>
              <span className="event-icon"><HolidayIcon icon={item.icon} size={20} /></span>
              <div className="day-event-copy">
                <h4>{item.name}</h4>
                <span>{REPEATS[item.repeat]} · 从 {item.date} 开始{item.pinned ? ' · 岛上置顶' : ''}</span>
                {item.note && <p>{item.note}</p>}
                {deleteId === item.id ? (
                  <div className="delete-confirm" role="alert">
                    <p>删除「{item.name}」？这个节日的重复提醒也会一起移除。</p>
                    <button type="button" className="cal-secondary" disabled={busy} onClick={() => onDeleteHolidayPrompt(null)}>保留</button>
                    <button type="button" className="cal-danger" disabled={busy} onClick={() => onDeleteHolidayConfirm(item.id)}>
                      {busy ? '正在删除…' : '确认删除'}
                    </button>
                  </div>
                ) : (
                  <div className="day-event-actions">
                    <button
                      type="button"
                      onClick={() => {
                        onFocusHoliday(item.id)
                        onCountdownMode('holiday')
                      }}
                      className="text-button"
                    >
                      放上撕页倒数
                    </button>
                    <button type="button" onClick={() => onStartEditHoliday(item)} className="text-button">编辑</button>
                    <button type="button" onClick={() => onDeleteHolidayPrompt(item.id)} className="text-button">删除</button>
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </aside>
  )
}
