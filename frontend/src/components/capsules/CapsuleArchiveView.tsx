import { useState } from 'react'
import { retrieveOwnCapsule, type CapsuleArchiveResponse } from '../../capsules/types'

function formatDay(iso: string | null): string {
  if (!iso) return ''
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`
  const dt = new Date(utc)
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10)
  const bj = new Date(dt.getTime() + 8 * 3600 * 1000)
  return bj.toISOString().slice(0, 10)
}

interface Props {
  archive: CapsuleArchiveResponse | null
  loading: boolean
  error: string
  onChanged: () => void
  onClose: () => void
}

export function CapsuleArchiveView({ archive, loading, error, onChanged, onClose }: Props) {
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')

  async function handleRetrieve(id: number) {
    setBusyId(id)
    setActionError('')
    try {
      await retrieveOwnCapsule(id)
      setConfirmId(null)
      onChanged()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '取回失败，请稍后再试')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return <p className="cap-empty">正在翻开时光匣……</p>
  }

  if (error) {
    return (
      <p className="form-error" role="alert">
        {error}
      </p>
    )
  }

  const opened = archive?.opened ?? []
  const mineBuried = archive?.mine_buried ?? []

  return (
    <div className="cap-archive-section">
      {opened.length === 0 ? (
        <p className="cap-empty">
          时光匣还是空的。去岛上挑一棵喜欢的树，把此刻的字条或照片轻轻埋进树根下吧。
        </p>
      ) : (
        opened.map((item) => (
          <article key={item.id} className="cap-card">
            <div className="cap-card-head">
              <span className="cap-card-title">{item.tree_name}</span>
              <span className="cap-meta">
                {formatDay(item.created_at)} 埋下 · {formatDay(item.opened_at)} 挖开
              </span>
            </div>
            {item.note && <p className="cap-note-body">{item.note}</p>}
            {item.attachment && (
              <a href={item.attachment.urls.original} target="_blank" rel="noreferrer">
                <img
                  src={item.attachment.urls.display}
                  alt={`${item.tree_name}时间胶囊照片`}
                  className="cap-photo-display"
                />
              </a>
            )}
            <span className="cap-meta">
              {item.author_display} 埋藏 · {item.opened_by_display || '偶遇'} 发现
            </span>
          </article>
        ))
      )}

      {mineBuried.length > 0 && (
        <>
          <div className="cap-section-label">我埋在树下、仍在等待偶遇的（仅自己可见）</div>
          {mineBuried.map((item) => (
            <article key={item.id} className="cap-card">
              <div className="cap-card-head">
                <span className="cap-card-title">{item.tree_name}</span>
                <span className="cap-meta">
                  {formatDay(item.created_at)} 埋下
                  {item.unlock_mode === 'scheduled' && item.unlock_date
                    ? ` · 约定 ${item.unlock_date}`
                    : ' · 偶遇即开'}
                </span>
              </div>
              {item.note && <p className="cap-note-body">{item.note}</p>}
              {item.attachment && (
                <img
                  src={item.attachment.urls.thumb}
                  alt={`${item.tree_name}已埋照片`}
                  className="cap-photo-thumb"
                />
              )}
              <div className="cap-photo-row">
                {confirmId === item.id ? (
                  <div className="cap-confirm-bar" role="alert">
                    <span className="cap-confirm-text">
                      取出后这颗未开启的胶囊会直接清除，不会保留在时光匣里，确认取出吗？
                    </span>
                    <div className="cap-confirm-actions">
                      <button
                        type="button"
                        className="px-btn px-btn-sm"
                        disabled={busyId === item.id}
                        onClick={() => handleRetrieve(item.id)}
                      >
                        {busyId === item.id ? '清除中…' : '确认清除'}
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setConfirmId(null)}
                      >
                        先留着
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setConfirmId(item.id)}
                  >
                    轻轻取回
                  </button>
                )}
              </div>
            </article>
          ))}
        </>
      )}

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      <div className="cap-actions">
        <button type="button" className="px-btn px-btn-sm" onClick={onClose}>
          合上时光匣
        </button>
      </div>
    </div>
  )
}
