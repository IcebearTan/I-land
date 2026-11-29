import { useEffect, useRef, useState } from 'react'
import { api, uploadImage } from '../api/client'
import { PixelIcon } from '../components/PixelIcon'
import { eventBus } from '../game/EventBus'
import { StudyChatMessageList } from './StudyChatMessageList'
import type {
  StudyAccount,
  StudyAttachment,
  StudyMessageItem,
  StudyPhase,
  StudySnapshot,
} from './types'

function mergeMessages(prev: StudyMessageItem[], incoming: StudyMessageItem[]): StudyMessageItem[] {
  const map = new Map<number, StudyMessageItem>()
  for (const item of prev) map.set(item.id, item)
  for (const item of incoming) map.set(item.id, item)
  return Array.from(map.values()).sort((a, b) => a.id - b.id)
}

export function StudyChatPanel({
  myAccount,
  myPhase,
  latestMessageId,
  collapsed,
  mobileHidden,
  onToggleCollapse,
  onUnreadChange,
  onSyncSnapshot,
}: {
  myAccount: StudyAccount
  myPhase: StudyPhase
  latestMessageId: number
  collapsed: boolean
  mobileHidden: boolean
  onToggleCollapse: () => void
  onUnreadChange: (count: number) => void
  onSyncSnapshot: (snap: StudySnapshot) => void
}) {
  const [messages, setMessages] = useState<StudyMessageItem[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [draft, setDraft] = useState('')
  const [pendingAtt, setPendingAtt] = useState<StudyAttachment | null>(null)
  const [uploadPct, setUploadPct] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadPreview, setUnreadPreview] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<StudyAttachment | null>(null)

  const listRef = useRef<HTMLDivElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const maxIdRef = useRef(0)
  const prevPhaseRef = useRef<StudyPhase>(myPhase)
  const isHidden = collapsed || mobileHidden

  const scrollToBottom = () => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }

  useEffect(() => {
    onUnreadChange(unreadCount)
  }, [unreadCount, onUnreadChange])

  useEffect(() => {
    if (!isHidden) {
      setUnreadCount(0)
      setUnreadPreview(null)
      window.requestAnimationFrame(scrollToBottom)
    }
  }, [isHidden])

  useEffect(() => {
    api<{ messages: StudyMessageItem[]; has_more: boolean; latest_message_id: number }>('/api/study/messages?limit=40')
      .then((res) => {
        setMessages(res.messages)
        setHasMore(res.has_more)
        maxIdRef.current = Math.max(res.latest_message_id, ...res.messages.map((m) => m.id), 0)
        window.requestAnimationFrame(scrollToBottom)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (latestMessageId <= maxIdRef.current) return
    const cursor = maxIdRef.current
    api<{ messages: StudyMessageItem[] }>(`/api/study/messages?after_id=${cursor}&limit=60`)
      .then((res) => {
        if (!res.messages.length) return
        maxIdRef.current = Math.max(maxIdRef.current, ...res.messages.map((m) => m.id))
        const el = listRef.current
        const nearBottom = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 96
        setMessages((prev) => mergeMessages(prev, res.messages))

        const last = res.messages[res.messages.length - 1]
        eventBus.emit('STUDY_SPEECH_BUBBLE', {
          sender: last.sender,
          text: last.body,
          hasImage: Boolean(last.attachment),
          isMine: last.sender === myAccount,
        })

        const incomingFromPartner = res.messages.filter((m) => m.sender !== myAccount)
        if (incomingFromPartner.length > 0 && (isHidden || (myPhase === 'focusing' && !nearBottom))) {
          const latestPartner = incomingFromPartner[incomingFromPartner.length - 1]
          setUnreadCount((c) => c + incomingFromPartner.length)
          setUnreadPreview(`${latestPartner.sender_display}：${latestPartner.body || '[发来一张截图]'}`)
        }
        if (!isHidden && (nearBottom || last.sender === myAccount)) {
          window.requestAnimationFrame(scrollToBottom)
        }
      })
      .catch(() => {})
  }, [latestMessageId, myAccount, myPhase, isHidden])

  useEffect(() => {
    if (prevPhaseRef.current !== 'resting' && myPhase === 'resting') {
      setUnreadPreview(null)
      if (collapsed) onToggleCollapse()
    }
    prevPhaseRef.current = myPhase
  }, [myPhase, collapsed, onToggleCollapse])

  async function handleLoadOlder() {
    if (!messages.length || loadingMore) return
    setLoadingMore(true)
    try {
      const oldest = messages[0].id
      const res = await api<{ messages: StudyMessageItem[]; has_more: boolean }>(
        `/api/study/messages?before_id=${oldest}&limit=30`,
      )
      setMessages((prev) => mergeMessages(res.messages, prev))
      setHasMore(res.has_more)
    } catch {
      // ignore transient error
    } finally {
      setLoadingMore(false)
    }
  }

  async function handleUploadFile(file: File) {
    setError('')
    setUploadPct(0)
    try {
      const { promise } = uploadImage<{ attachment: StudyAttachment }>('/api/uploads', file, (f) =>
        setUploadPct(Math.round(f * 100)),
      )
      const res = await promise
      setPendingAtt(res.attachment)
    } catch (err) {
      setError(err instanceof Error ? err.message : '截图上传失败')
    } finally {
      setUploadPct(null)
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault()
    const body = draft.trim()
    if ((!body && !pendingAtt) || sending || uploadPct !== null) return
    setSending(true)
    setError('')
    const cid = `study-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    try {
      const res = await api<{ message: StudyMessageItem; snapshot?: StudySnapshot }>('/api/study/messages', {
        method: 'POST',
        body: JSON.stringify({ body, attachment_id: pendingAtt?.id ?? '', client_id: cid }),
      })
      maxIdRef.current = Math.max(maxIdRef.current, res.message.id)
      setMessages((prev) => mergeMessages(prev, [res.message]))
      setDraft('')
      setPendingAtt(null)
      eventBus.emit('STUDY_SPEECH_BUBBLE', {
        sender: res.message.sender,
        text: res.message.body,
        hasImage: Boolean(res.message.attachment),
        isMine: true,
      })
      if (res.snapshot) onSyncSnapshot(res.snapshot)
      window.requestAnimationFrame(scrollToBottom)
    } catch (err) {
      setError(err instanceof Error ? err.message : '发送失败，请重试')
    } finally {
      setSending(false)
    }
  }

  async function handleDeleteMessage(id: number) {
    try {
      await api(`/api/study/messages/${id}`, { method: 'DELETE' })
      setMessages((prev) => prev.filter((m) => m.id !== id))
    } catch {
      // ignore
    }
  }

  return (
    <section
      className={`study-chat px-panel-compact${collapsed ? ' is-collapsed' : ''}${mobileHidden ? ' is-mobile-hidden' : ''}`}
      aria-label="书房专属轻聊"
    >
      <div className="study-chat-head">
        <div className="study-chat-title">
          <PixelIcon name="chat" size={16} />
          <span>书房轻聊</span>
          {myPhase === 'focusing' && <span className="study-dnd-tag">柔光免打扰</span>}
          {unreadCount > 0 && collapsed && <span className="study-unread-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
        </div>
        <button
          type="button"
          className="study-collapse-btn"
          onClick={() => {
            setUnreadCount(0)
            setUnreadPreview(null)
            onToggleCollapse()
          }}
        >
          {collapsed ? '展开轻聊' : '收起'}
        </button>
      </div>

      {collapsed && (
        <button
          type="button"
          className={`study-collapsed-bar${unreadPreview ? ' has-unread' : ''}`}
          onClick={() => {
            setUnreadCount(0)
            setUnreadPreview(null)
            onToggleCollapse()
          }}
        >
          {unreadPreview || '轻聊已收起 · 新消息仍会浮现在小人头顶'}
        </button>
      )}

      {!collapsed && (
        <>
          <div
            ref={listRef}
            className="study-msg-list"
            onScroll={() => {
              const el = listRef.current
              if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 40) {
                setUnreadCount(0)
                setUnreadPreview(null)
              }
            }}
          >
            <StudyChatMessageList
              messages={messages}
              myAccount={myAccount}
              hasMore={hasMore}
              loadingMore={loadingMore}
              onLoadOlder={handleLoadOlder}
              onDeleteMessage={handleDeleteMessage}
              onOpenLightbox={setLightbox}
            />
          </div>

          {pendingAtt && (
            <div className="study-att-preview">
              <img src={pendingAtt.urls.thumb} alt="待发送截图" />
              <span>已附截图，可配一句短聊发出</span>
              <button type="button" className="study-att-remove" onClick={() => setPendingAtt(null)}>移除</button>
            </div>
          )}
          {uploadPct !== null && <div className="study-att-preview">正在上传截图 {uploadPct}%…</div>}
          {error && <p className="study-chat-err" role="alert">{error}</p>}

          <form className="study-composer" onSubmit={handleSend}>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void handleUploadFile(f)
              }}
            />
            <button
              type="button"
              className="px-slot study-upload-slot"
              title="上传或粘贴题目截图"
              aria-label="上传题目截图"
              disabled={uploadPct !== null}
              onClick={() => fileRef.current?.click()}
            >
              <PixelIcon name="spark" size={16} />
            </button>
            <textarea
              className="px-input study-chat-input"
              rows={1}
              maxLength={1000}
              value={draft}
              placeholder="发句轻聊，会在小人头顶轻柔浮现…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229 && window.innerWidth > 820) {
                  e.preventDefault()
                  void handleSend()
                }
              }}
              onPaste={(e) => {
                const items = e.clipboardData?.items
                if (!items) return
                for (const item of items) {
                  if (item.type.startsWith('image/')) {
                    const file = item.getAsFile()
                    if (file) {
                      e.preventDefault()
                      void handleUploadFile(file)
                    }
                    break
                  }
                }
              }}
            />
            <button
              type="submit"
              className="px-btn px-btn-accent px-btn-sm study-send-btn"
              disabled={sending || uploadPct !== null || (!draft.trim() && !pendingAtt)}
            >
              发送
            </button>
          </form>
        </>
      )}

      {lightbox && (
        <div className="modal-mask study-lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <div className="px-panel-compact study-lightbox-box" onClick={(e) => e.stopPropagation()}>
            <div className="study-lightbox-head">
              <span>截图预览</span>
              <button type="button" className="px-slot" onClick={() => setLightbox(null)} aria-label="关闭截图预览">
                <PixelIcon name="close" size={16} />
              </button>
            </div>
            <img src={lightbox.urls.display} alt={lightbox.original_name || '放大截图'} className="study-lightbox-img" />
          </div>
        </div>
      )}
    </section>
  )
}
