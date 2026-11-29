import { useEffect, useRef, useState } from 'react'
import { ApiError, uploadImage } from '../../api/client'
import {
  buryCapsule,
  type CapsuleAttachment,
  type CapsuleItem,
  type CapsuleMarkerStyle,
  type CapsuleUnlockMode,
} from '../../capsules/types'

const MARKERS: ReadonlyArray<{ id: CapsuleMarkerStyle; label: string; sub: string }> = [
  { id: 'soil', label: '松动新土', sub: '一小撮刚翻过的新土' },
  { id: 'pebble', label: '鹅卵石', sub: '树根旁一粒小圆石' },
  { id: 'clover', label: '三叶草', sub: '悄悄冒头的一簇草叶' },
]

function todayShanghaiIso(): string {
  const now = new Date(Date.now() + 8 * 3600 * 1000)
  return now.toISOString().slice(0, 10)
}

interface Props {
  treeId: string
  treeName: string
  hidden?: boolean
  onDirtyChange?: (dirty: boolean) => void
  onBuried: (capsule: CapsuleItem) => void
  onSurpriseHit: () => void
  onCancel: () => void
}

export function CapsuleBuryForm({
  treeId,
  treeName,
  hidden = false,
  onDirtyChange,
  onBuried,
  onSurpriseHit,
  onCancel,
}: Props) {
  const [note, setNote] = useState('')
  const [marker, setMarker] = useState<CapsuleMarkerStyle>('soil')
  const [mode, setMode] = useState<CapsuleUnlockMode>('on_find')
  const [unlockDate, setUnlockDate] = useState(todayShanghaiIso)
  const [photo, setPhoto] = useState<CapsuleAttachment | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadPct, setUploadPct] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const isDirty = note.trim().length > 0 || photo !== null || uploading

  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  useEffect(() => {
    return () => {
      onDirtyChange?.(false)
    }
  }, [onDirtyChange])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploading) return
    setError('')
    setUploading(true)
    setUploadPct(0)
    try {
      const handle = uploadImage<{ attachment: CapsuleAttachment }>('/api/uploads', file, (f) =>
        setUploadPct(Math.round(f * 100)),
      )
      const res = await handle.promise
      setPhoto(res.attachment)
    } catch (err) {
      setError(err instanceof Error ? err.message : '照片上传失败，请再试一次')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving || uploading) return
    const cleanNote = note.trim()
    if (!cleanNote && !photo) {
      setError('至少写一句字条，或者放一张照片再埋下去吧')
      return
    }
    if (mode === 'scheduled' && !unlockDate) {
      setError('请选一个约定开启的日期')
      return
    }
    setSaving(true)
    setError('')
    try {
      const created = await buryCapsule({
        tree_id: treeId,
        marker_style: marker,
        unlock_mode: mode,
        unlock_date: mode === 'scheduled' ? unlockDate : null,
        note: cleanNote,
        attachment_id: photo?.id ?? '',
      })
      onBuried(created)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const detail = (err.payload as { detail?: { code?: string } } | null)?.detail
        if (detail?.code === 'tree_occupied_by_surprise') {
          onSurpriseHit()
          return
        }
      }
      setError(err instanceof Error ? err.message : '暂时无法埋下这颗时间胶囊')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="cap-form" hidden={hidden} aria-hidden={hidden} onSubmit={handleSubmit}>
      <p className="cap-intro">
        埋在「{treeName}」树根下。系统不会发任何提醒或红点，等某天散步摇树时自然偶遇。
      </p>

      <label className="cap-field">
        <span className="cap-field-head">
          <span>留一张字条</span>
          <span className="cap-meta">{note.length} / 600</span>
        </span>
        <textarea
          className="px-input cap-textarea"
          maxLength={600}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="写下此刻想留住的一段话，或者只放一张照片也可以……"
        />
      </label>

      <div className="cap-field">
        <span>附一张照片（选填）</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="cap-file-input"
          onChange={handleFileChange}
        />
        {photo ? (
          <div className="cap-photo-preview">
            <img src={photo.urls.thumb} alt="胶囊照片预览" className="cap-photo-thumb" />
            <div className="cap-photo-row">
              <button
                type="button"
                className="text-button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                换一张
              </button>
              <button type="button" className="text-button" onClick={() => setPhoto(null)}>
                移走照片
              </button>
            </div>
          </div>
        ) : (
          <div className="cap-photo-row">
            <button
              type="button"
              className="px-btn px-btn-sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? `上传中 ${uploadPct}%…` : '挑选一张照片'}
            </button>
            <span className="cap-meta">支持 JPG / PNG / WebP</span>
          </div>
        )}
      </div>

      <div className="cap-field">
        <span>开启时机</span>
        <div className="cap-choice-grid" role="radiogroup" aria-label="开启时机">
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'on_find'}
            className={`cap-choice${mode === 'on_find' ? ' is-active' : ''}`}
            onClick={() => setMode('on_find')}
          >
            <span>偶遇即开</span>
            <span className="cap-choice-sub">摇树发现即可挖开</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'scheduled'}
            className={`cap-choice${mode === 'scheduled' ? ' is-active' : ''}`}
            onClick={() => setMode('scheduled')}
          >
            <span>约定日期</span>
            <span className="cap-choice-sub">到期前只见封存盒</span>
          </button>
        </div>
      </div>

      {mode === 'scheduled' && (
        <label className="cap-field">
          <span>约定开启日期</span>
          <input
            type="date"
            className="px-input"
            min={todayShanghaiIso()}
            value={unlockDate}
            onChange={(e) => setUnlockDate(e.target.value)}
            required
          />
        </label>
      )}

      <div className="cap-field">
        <span>树根留下的微痕</span>
        <div className="cap-choice-grid" role="radiogroup" aria-label="树根留下的微痕">
          {MARKERS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={marker === m.id}
              className={`cap-choice${marker === m.id ? ' is-active' : ''}`}
              onClick={() => setMarker(m.id)}
            >
              <span>{m.label}</span>
              <span className="cap-choice-sub">{m.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="cap-actions">
        <button type="button" className="px-btn px-btn-sm" onClick={onCancel}>
          先不埋
        </button>
        <button type="submit" className="px-btn px-btn-accent px-btn-sm" disabled={saving || uploading}>
          {saving ? '覆土中…' : '轻轻埋进树根下'}
        </button>
      </div>
    </form>
  )
}
