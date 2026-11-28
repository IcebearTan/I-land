import { Fragment, useState } from 'react'
import { CharacterPortrait } from '../components/CharacterPortrait'
import type { StudyAccount, StudyAttachment, StudyMessageItem } from './types'

const FIVE_MINUTES_MS = 5 * 60 * 1000
const GROUP_WINDOW_MS = 3 * 60 * 1000

function parseTimeMs(iso: string): number {
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? 0 : t
}

function shortClock(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function formatDivider(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  const hhmm = shortClock(iso)
  if (sameDay) return hhmm
  return `${d.getMonth() + 1}/${d.getDate()} ${hhmm}`
}

export function StudyChatMessageList({
  messages,
  myAccount,
  hasMore,
  loadingMore,
  onLoadOlder,
  onDeleteMessage,
  onOpenLightbox,
}: {
  messages: StudyMessageItem[]
  myAccount: StudyAccount
  hasMore: boolean
  loadingMore: boolean
  onLoadOlder: () => void
  onDeleteMessage: (id: number) => void
  onOpenLightbox: (att: StudyAttachment) => void
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null)

  if (messages.length === 0) {
    return (
      <div className="study-chat-empty">
        <p className="study-chat-empty-main">桌边轻聊，发出的短句会轻柔浮现在小人头顶</p>
        <p className="study-chat-empty-sub">遇到难题也可以直接截图或粘贴发给对方</p>
      </div>
    )
  }

  return (
    <>
      {hasMore && (
        <button type="button" className="study-older-btn" disabled={loadingMore} onClick={onLoadOlder}>
          {loadingMore ? '翻阅中…' : '翻看更早的便签'}
        </button>
      )}
      {messages.map((m, idx) => {
        const mine = m.sender === myAccount
        const prev = idx > 0 ? messages[idx - 1] : null
        const curMs = parseTimeMs(m.created_at)
        const prevMs = prev ? parseTimeMs(prev.created_at) : 0
        const showDivider = !prev || (curMs > 0 && prevMs > 0 && curMs - prevMs >= FIVE_MINUTES_MS)
        const sameGroup =
          !showDivider &&
          Boolean(prev) &&
          prev!.sender === m.sender &&
          curMs > 0 &&
          prevMs > 0 &&
          curMs - prevMs < GROUP_WINDOW_MS
        const isSelected = selectedId === m.id

        return (
          <Fragment key={m.id}>
            {showDivider && (
              <div className="study-time-divider" aria-hidden="true">
                <span>{formatDivider(m.created_at)}</span>
              </div>
            )}
            <article
              className={`study-msg-row${mine ? ' is-mine' : ' is-partner'}${sameGroup ? ' is-grouped' : ''}${isSelected ? ' is-selected' : ''}`}
            >
              <div className="study-msg-avatar-col" aria-hidden="true">
                {!sameGroup && (
                  <div className="study-msg-avatar">
                    <CharacterPortrait character={m.sender} size={22} />
                  </div>
                )}
              </div>

              <div className="study-msg-col">
                {!sameGroup && (
                  <header className="study-msg-meta">
                    <span className="study-msg-name">{m.sender_display}</span>
                    <span className="study-msg-time">{shortClock(m.created_at)}</span>
                  </header>
                )}

                <div className="study-bubble-line">
                  <div
                    className={`study-bubble${!m.body && m.attachment ? ' is-img-only' : ''}`}
                    onClick={() => {
                      if (mine) setSelectedId((cur) => (cur === m.id ? null : m.id))
                    }}
                  >
                    {m.body && <p className="study-msg-body">{m.body}</p>}
                    {m.attachment && (
                      <button
                        type="button"
                        className="study-msg-img-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenLightbox(m.attachment!)
                        }}
                        aria-label="放大查看截图"
                      >
                        <img src={m.attachment.urls.thumb} alt={m.attachment.original_name || '题目截图'} loading="lazy" />
                      </button>
                    )}
                  </div>

                  {mine && (
                    <button
                      type="button"
                      className="study-msg-del"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedId(null)
                        onDeleteMessage(m.id)
                      }}
                    >
                      撤回
                    </button>
                  )}
                </div>
              </div>
            </article>
          </Fragment>
        )
      })}
    </>
  )
}
