import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError, uploadImage } from '../api/client'
import { eventBus } from '../game/EventBus'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { CountdownCard } from './CountdownCard'
import { HolidayIcon } from './HolidayIcon'
import { HolidayDateField } from './HolidayDateField'
import { PixelIcon } from '../components/PixelIcon'
import { getActiveSeason, isWinterSeason, onSeasonChange, type SeasonMode } from '../visual/season'
import { ICONS, PRESETS, REPEATS, STYLES, THEMES, themeVars } from './design'
import type { Holiday, HolidayDraft, IconId, StyleId, ThemeId } from './design'
import { anniversaryDayKey, isChristmasDay, localDateKey, monthCells, nextOccurrence, occursOn, validDate } from './dates'
import type { Repeat } from './dates'
import type { Meta } from '../types'
import { MemoryEditor } from './MemoryEditor'
import { PhotoViewer } from './MemoryCards'
import { MemoryTrash } from './MemoryTrash'
import { WallCalendarMonth } from './WallCalendarMonth'
import { CalendarSideJournal } from './CalendarSideJournal'
import { fileUrl, MAX_PHOTOS } from './memories'
import type { AttachmentInfo, MemoryDraft, MemoryRecord } from './memories'
import './calendar.css'

function blank(date: string): HolidayDraft { return { name: '', date, repeat: 'yearly', note: '', icon: 'heart', color: 'rose', style: 'letter', pinned: false } }
function photoSnapshot(draft: MemoryDraft): string {
  return JSON.stringify(draft.photos.map(photo => [photo.key, photo.attachmentId]))
}
function safeRandomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const b = crypto.getRandomValues(new Uint8Array(16))
    b[6] = (b[6] & 0x0f) | 0x40
    b[8] = (b[8] & 0x3f) | 0x80
    const h = Array.from(b, n => n.toString(16).padStart(2, '0')).join('')
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
  }
  return `mem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function CalendarFeature() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Holiday[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [revision, setRevision] = useState(0)
  const [today, setToday] = useState(localDateKey)
  const [month, setMonth] = useState(() => localDateKey().slice(0, 7) + '-01')
  const [selectedDay, setSelectedDay] = useState(localDateKey)
  const [editor, setEditor] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [draft, setDraft] = useState<HolidayDraft>(() => blank(localDateKey()))
  const initialDraft = useRef('')
  const [busy, setBusy] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [discard, setDiscard] = useState<'close' | 'view' | null>(null)
  const [notice, setNotice] = useState('')
  const [highlightId, setHighlightId] = useState<number | null>(null)
  const [startDate, setStartDate] = useState<string | null>(null)
  const [season, setSeason] = useState<SeasonMode>(() => getActiveSeason())
  const winterMode = isWinterSeason(season)
  const [countdownMode, setCountdownMode] = useState<'christmas' | 'holiday'>(() =>
    isWinterSeason(getActiveSeason()) ? 'christmas' : 'holiday',
  )
  const dirty = editor && JSON.stringify(draft) !== initialDraft.current

  // ── 每日记忆 ────────────────────────────────────────────────
  const [view, setView] = useState<'calendar' | 'trash'>('calendar')
  const [monthMemories, setMonthMemories] = useState<MemoryRecord[]>([])
  const [memoriesError, setMemoriesError] = useState('')
  const [memoryEditing, setMemoryEditing] = useState<MemoryDraft | null>(null)
  const [editorSession, setEditorSession] = useState(0)
  const initialMemory = useRef({ fields: '', photos: '' })
  const [memoryBusy, setMemoryBusy] = useState(false)
  const [memoryError, setMemoryError] = useState('')
  const [conflict, setConflict] = useState<MemoryRecord | null>(null)
  const [deletingMemory, setDeletingMemory] = useState<MemoryRecord | null>(null)
  const [viewer, setViewer] = useState<{ memoryId: number; index: number } | null>(null)
  const [trashItems, setTrashItems] = useState<MemoryRecord[]>([])
  const [trashKeepDays, setTrashKeepDays] = useState(30)
  const [trashLoading, setTrashLoading] = useState(false)
  const [trashError, setTrashError] = useState('')
  const memoryDirty = !!memoryEditing && (
    photoSnapshot(memoryEditing) !== initialMemory.current.photos
    || JSON.stringify({ ...memoryEditing, photos: [] }) !== initialMemory.current.fields
  )
  const isMemoryOpen = Boolean(memoryEditing)
  const uploadHandles = useRef(new Map<string, { abort: () => void }>())
  const photoFiles = useRef(new Map<string, File>())

  function releasePhotos(photos: MemoryDraft['photos']) {
    for (const photo of photos) {
      if (photo.previewUrl.startsWith('blob:')) URL.revokeObjectURL(photo.previewUrl)
      uploadHandles.current.get(photo.key)?.abort()
      uploadHandles.current.delete(photo.key)
      photoFiles.current.delete(photo.key)
    }
  }

  function releaseDrafts() {
    if (memoryEditing) releasePhotos(memoryEditing.photos)
  }

  function forceCloseCalendar() {
    releaseDrafts()
    setOpen(false); setEditor(false); setMemoryEditing(null); setDeleteId(null); setDeletingMemory(null)
    setDiscard(null); setConflict(null); setMemoryError(''); setActionError('')
    setView('calendar'); setViewer(null)
    eventBus.emit('PANEL_CLOSED', { panel: 'calendar' })
  }

  function close() {
    if (viewer) { setViewer(null); return } // 大图开着时，Esc/点击只收起大图
    if (discard) { setDiscard(null); return } // 二次确认弹窗开着时，Esc/关闭只收起确认继续编辑
    if (busy || memoryBusy) return
    if (dirty || memoryDirty) { setDiscard('close'); return }
    forceCloseCalendar()
  }

  const dialog = useDialogFocus(open, close, Boolean(discard || viewer))
  const confirmDialog = useDialogFocus(Boolean(discard), () => setDiscard(null))
  useEffect(() => {
    return onSeasonChange((next) => {
      setSeason(next)
      if (isWinterSeason(next)) setCountdownMode('christmas')
      else setCountdownMode('holiday')
    })
  }, [])
  useEffect(() => {
    const show = () => {
      setOpen(true); setRevision(value => value + 1)
      eventBus.emit('PANEL_OPENED', { panel: 'calendar' })
    }
    eventBus.on('OPEN_CALENDAR', show)
    return () => eventBus.off('OPEN_CALENDAR', show)
  }, [])
  const hasLoadedItems = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    if (!hasLoadedItems.current) setLoading(true)
    setLoadError('')
    api<{ anniversaries: Holiday[] }>('/api/anniversaries', { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) {
          hasLoadedItems.current = true
          setItems(data.anniversaries)
        }
      })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : '暂时无法读取日历') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    api<Meta>('/api/meta', { signal: controller.signal })
      .then(meta => {
        if (!controller.signal.aborted && meta.start_date) setStartDate(meta.start_date)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [revision])
  useEffect(() => {
    const refresh = () => {
      setToday(localDateKey())
      if (!document.hidden) setRevision(value => value + 1)
    }
    const timer = window.setInterval(refresh, 60_000)
    const onVisible = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  // 当前月历网格（42 格）内的记忆：月历缩略图与日详情共用
  const cells = useMemo(() => monthCells(month), [month])
  useEffect(() => {
    if (!open || view !== 'calendar' || isMemoryOpen) return
    const controller = new AbortController()
    setMemoriesError('')
    api<{ memories: MemoryRecord[] }>(`/api/memories?start=${cells[0]}&end=${cells[cells.length - 1]}`, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setMonthMemories(data.memories) })
      .catch(error => {
        if (controller.signal.aborted) return
        setMonthMemories([])
        setMemoriesError(error instanceof Error ? error.message : '暂时无法读取记忆')
      })
    return () => controller.abort()
  }, [open, view, isMemoryOpen, cells, revision])
  useEffect(() => {
    if (!open || view !== 'trash') return
    const controller = new AbortController()
    setTrashLoading(true); setTrashError('')
    api<{ memories: MemoryRecord[]; keep_days: number }>('/api/memories/deleted', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) { setTrashItems(data.memories); setTrashKeepDays(data.keep_days) } })
      .catch(error => { if (!controller.signal.aborted) setTrashError(error instanceof Error ? error.message : '暂时无法读取回收站') })
      .finally(() => { if (!controller.signal.aborted) setTrashLoading(false) })
    return () => controller.abort()
  }, [open, view, revision])
  useEffect(() => {
    if (!open || !dialog.current) return
    dialog.current.scrollTop = 0
    if (isMemoryOpen) dialog.current.querySelector<HTMLTextAreaElement>('[name="memory-description"]')?.focus()
    else if (editor) dialog.current.querySelector<HTMLInputElement>('[name="holiday-name"]')?.focus()
  }, [editor, open, isMemoryOpen, editorSession, dialog])
  useEffect(() => {
    if (!discard || !confirmDialog.current) return
    confirmDialog.current.querySelector<HTMLButtonElement>('.cal-primary')?.focus()
  }, [discard, confirmDialog])

  const upcoming = items.map(item => ({ item, next: nextOccurrence(item, today) }))
    .filter((entry): entry is { item: Holiday; next: string } => !!entry.next)
    .sort((a, b) => a.next.localeCompare(b.next) || a.item.id - b.item.id)
  const featured = upcoming.find(({ item }) => item.pinned) ?? upcoming[0]
  const selectedItems = items.filter(item => occursOn(item, selectedDay))
  const anniv180Day = useMemo(() => anniversaryDayKey(startDate, 180), [startDate])
  const highlighted = items.find(item => item.id === highlightId) ?? selectedItems[0] ?? featured?.item
  const selectedMemories = monthMemories.filter(item => item.date === selectedDay)
  const viewerMemory = viewer ? monthMemories.find(item => item.id === viewer.memoryId) : null

  function selectDay(key: string) {
    if (!validDate(key)) return
    setSelectedDay(key); setMonth(key.slice(0, 7) + '-01'); setHighlightId(null); setDeleteId(null); setDeletingMemory(null); setActionError('')
    const hasCustomHoliday = items.some(item => occursOn(item, key))
    if (winterMode && isChristmasDay(key) && !hasCustomHoliday) {
      setCountdownMode('christmas')
    } else if (hasCustomHoliday) {
      setCountdownMode('holiday')
    }
  }
  function startEdit(item?: Holiday) {
    const next = item ? { name: item.name, date: item.date, repeat: item.repeat, note: item.note,
      icon: item.icon in ICONS ? item.icon : 'heart', color: item.color in THEMES ? item.color : 'rose',
      style: item.style in STYLES ? item.style : 'letter', pinned: item.pinned } as HolidayDraft : blank(selectedDay)
    setDraft(next); initialDraft.current = JSON.stringify(next); setEditId(item?.id ?? null)
    setEditor(true); setEditorSession(v => v + 1); setActionError(''); setDeleteId(null); setDiscard(null); setNotice('')
  }
  function cancelEdit() { if (busy) return; if (dirty) setDiscard('view'); else setEditor(false) }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!draft.name.trim() || !validDate(draft.date)) { setActionError('请填写名称和有效日期。'); return }
    setBusy(true); setActionError('')
    try {
      const { anniversary } = await api<{ anniversary: Holiday }>(editId ? `/api/anniversaries/${editId}` : '/api/anniversaries', {
        method: editId ? 'PUT' : 'POST', body: JSON.stringify({ ...draft, name: draft.name.trim() }),
      })
      // 取消在途的旧列表请求，重新读取服务端的置顶状态。
      setRevision(value => value + 1)
      setItems(previous => [...previous.filter(item => item.id !== anniversary.id).map(item => anniversary.pinned ? { ...item, pinned: false } : item), anniversary])
      const day = nextOccurrence(anniversary, today) ?? anniversary.date
      setSelectedDay(day); setMonth(day.slice(0, 7) + '-01'); setHighlightId(anniversary.id); setCountdownMode('holiday')
      setEditor(false); setNotice(editId ? '已更新这个特别的日子。' : '新的期待，已经记进日历。')
    } catch (error) { setActionError(error instanceof Error ? error.message : '保存失败，编辑内容已保留，请重试。') }
    finally { setBusy(false) }
  }
  async function remove(id: number) {
    if (busy) return
    setBusy(true); setActionError('')
    try {
      await api(`/api/anniversaries/${id}`, { method: 'DELETE' })
      setItems(previous => previous.filter(item => item.id !== id)); setRevision(value => value + 1)
      setDeleteId(null); setHighlightId(null); setNotice('这个节日已从日历移除。')
    } catch (error) { setActionError(error instanceof Error ? error.message : '删除失败，请重试') }
    finally { setBusy(false) }
  }

  // ── 记忆编辑器 ──────────────────────────────────────────────
  function startMemoryEdit(memory?: MemoryRecord) {
    const base: MemoryDraft = memory
      ? { id: memory.id, version: memory.version, clientId: '', date: memory.date, title: memory.title, description: memory.description,
          mood: memory.mood, weatherType: memory.weather.type || '', weatherNote: memory.weather.note, location: memory.location,
          photos: memory.attachments.map(id => ({ key: `server-${id}`, attachmentId: id, name: 'photo', previewUrl: fileUrl(id, 'thumb'), status: 'done' as const, progress: 1, error: '' })) }
      : { id: null, version: 0, clientId: safeRandomUuid(), date: selectedDay, title: '', description: '', mood: '', weatherType: '', weatherNote: '', location: '', photos: [] }
    releaseDrafts()
    setMemoryEditing(base)
    setEditorSession(v => v + 1)
    initialMemory.current = { fields: JSON.stringify({ ...base, photos: [] }), photos: photoSnapshot(base) }
    setMemoryError(''); setConflict(null); setEditor(false); setDeleteId(null); setDeletingMemory(null); setDiscard(null); setNotice('')
  }
  function cancelMemoryEdit() {
    if (memoryBusy) return
    if (memoryDirty) { setDiscard('view'); return }
    closeMemoryEdit()
  }
  function closeMemoryEdit() {
    if (memoryEditing) releasePhotos(memoryEditing.photos)
    setMemoryEditing(null); setConflict(null); setMemoryError('')
  }
  function patchMemory(patch: Partial<MemoryDraft>) {
    setMemoryEditing(current => current ? { ...current, ...patch } : current)
  }
  function startUpload(key: string, file: File) {
    photoFiles.current.set(key, file)
    const handle = uploadImage<{ attachment: AttachmentInfo }>('/api/uploads', file, fraction => {
      setMemoryEditing(current => current && { ...current, photos: current.photos.map(photo => photo.key === key ? { ...photo, progress: fraction } : photo) })
    })
    uploadHandles.current.set(key, handle)
    handle.promise.then(result => {
      uploadHandles.current.delete(key)
      setMemoryEditing(current => {
        if (!current) return current
        return {
          ...current,
          photos: current.photos.map(photo => {
            if (photo.key !== key) return photo
            if (photo.previewUrl.startsWith('blob:')) URL.revokeObjectURL(photo.previewUrl)
            return { ...photo, status: 'done' as const, attachmentId: result.attachment.id, previewUrl: result.attachment.urls.thumb, progress: 1, error: '' }
          }),
        }
      })
    }).catch((error: unknown) => {
      uploadHandles.current.delete(key)
      const message = error instanceof ApiError && error.status === 401
        ? '登录已过期，重新登录后可以接着传'
        : error instanceof Error ? error.message : '上传失败'
      setMemoryEditing(current => current && { ...current, photos: current.photos.map(photo => photo.key === key
        ? { ...photo, status: 'error' as const, error: message }
        : photo) })
    })
  }
  function addMemoryFiles(files: File[]) {
    const current = memoryEditing
    if (!current) return
    const room = MAX_PHOTOS - current.photos.length
    const accepted = files.slice(0, room)
    if (files.length > room) setMemoryError(`一条记忆最多放 ${MAX_PHOTOS} 张照片，多出来的 ${files.length - room} 张没有加入。`)
    if (!accepted.length) return
    const additions = accepted.map(file => {
      const key = safeRandomUuid()
      return { entry: { key, attachmentId: null, name: file.name, previewUrl: URL.createObjectURL(file), status: 'uploading' as const, progress: 0, error: '' }, file, key }
    })
    setMemoryEditing(latest => latest ? { ...latest, photos: [...latest.photos, ...additions.map(item => item.entry)].slice(0, MAX_PHOTOS) } : latest)
    for (const item of additions) startUpload(item.key, item.file)
  }
  function retryPhoto(key: string) {
    const file = photoFiles.current.get(key)
    if (!file) { setMemoryError('这张照片需要重新选择一次。'); return }
    setMemoryEditing(latest => latest ? { ...latest, photos: latest.photos.map(photo => photo.key === key ? { ...photo, status: 'uploading' as const, progress: 0, error: '' } : photo) } : latest)
    startUpload(key, file)
  }
  function removePhoto(key: string) {
    uploadHandles.current.get(key)?.abort()
    uploadHandles.current.delete(key)
    photoFiles.current.delete(key)
    setMemoryEditing(latest => {
      if (!latest) return latest
      const target = latest.photos.find(item => item.key === key)
      if (target?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(target.previewUrl)
      return { ...latest, photos: latest.photos.filter(item => item.key !== key) }
    })
  }
  function movePhoto(key: string, delta: -1 | 1) {
    setMemoryEditing(latest => {
      if (!latest) return latest
      const photos = [...latest.photos]
      const index = photos.findIndex(photo => photo.key === key)
      const target = index + delta
      if (index < 0 || target < 0 || target >= photos.length) return latest
      ;[photos[index], photos[target]] = [photos[target], photos[index]]
      return { ...latest, photos }
    })
  }
  async function saveMemory() {
    const current = memoryEditing
    if (!current || memoryBusy) return
    if (!validDate(current.date)) { setMemoryError('请选一个有效的日期。'); return }
    if (current.photos.some(photo => photo.status === 'uploading')) { setMemoryError('照片还在上传中，稍等一下再保存。'); return }
    if (current.photos.some(photo => photo.status === 'error')) { setMemoryError('有照片没传成功，请先重试或移除后再保存。'); return }
    const attachments = current.photos.filter(photo => photo.status === 'done' && photo.attachmentId).map(photo => photo.attachmentId as string)
    if (!attachments.length && !current.description.trim()) { setMemoryError('至少放一张照片，或写下一句描述。'); return }
    setMemoryBusy(true); setMemoryError(''); setConflict(null)
    const payload = {
      date: current.date, title: current.title, description: current.description, mood: current.mood,
      weather_type: current.weatherType, weather_note: current.weatherNote, location: current.location,
      attachments, client_id: current.clientId,
    }
    try {
      const { memory } = await api<{ memory: MemoryRecord }>(
        current.id ? `/api/memories/${current.id}` : '/api/memories',
        { method: current.id ? 'PUT' : 'POST', body: JSON.stringify(current.id ? { ...payload, version: current.version } : payload) },
      )
      releasePhotos(current.photos)
      setMemoryEditing(null)
      setRevision(value => value + 1) // 刷新月历缩略图与日详情
      setSelectedDay(memory.date); setMonth(memory.date.slice(0, 7) + '-01')
      setNotice(current.id ? '这条记忆已更新。' : '这一天，已经好好收起来了。')
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const latest = (error.payload as { detail?: { memory?: MemoryRecord } } | null)?.detail?.memory ?? null
        setConflict(latest)
        setMemoryError(error.message || '对方刚刚更新了这条记忆。')
      } else if (error instanceof ApiError && error.status === 401) {
        setMemoryError('登录已过期。你写的都还在这里，重新登录后再回来保存。')
      } else {
        setMemoryError(error instanceof Error ? error.message : '保存失败，内容都保留着，请重试。')
      }
    } finally { setMemoryBusy(false) }
  }
  function loadConflictLatest() {
    if (!conflict || !memoryEditing) return
    const memory = conflict
    releasePhotos(memoryEditing.photos)
    const next: MemoryDraft = { ...memoryEditing,
      version: memory.version, date: memory.date, title: memory.title, description: memory.description,
      mood: memory.mood, weatherType: memory.weather.type || '', weatherNote: memory.weather.note, location: memory.location,
      photos: memory.attachments.map(id => ({ key: `server-${id}-${Date.now()}`, attachmentId: id, name: 'photo', previewUrl: fileUrl(id, 'thumb'), status: 'done' as const, progress: 1, error: '' })) }
    setMemoryEditing(next)
    initialMemory.current = { fields: JSON.stringify({ ...next, photos: [] }), photos: photoSnapshot(next) }
    setConflict(null); setMemoryError('已载入她的最新版本，改完再保存吧。')
  }
  async function removeMemory(memory: MemoryRecord) {
    if (memoryBusy) return
    setMemoryBusy(true); setActionError('')
    try {
      await api(`/api/memories/${memory.id}`, { method: 'DELETE' })
      setDeletingMemory(null); setRevision(value => value + 1)
      setMonthMemories(previous => previous.filter(item => item.id !== memory.id))
      setNotice('这条记忆已放进「最近删除」，30 天内可以找回。')
    } catch (error) {
      setActionError(error instanceof ApiError && error.status === 401 ? '登录已过期，请重新登录后再删。' : error instanceof Error ? error.message : '删除失败，请重试。')
    } finally { setMemoryBusy(false) }
  }
  async function restoreMemory(memory: MemoryRecord) {
    if (memoryBusy) return
    setMemoryBusy(true); setTrashError('')
    try {
      await api(`/api/memories/${memory.id}/restore`, { method: 'POST' })
      setRevision(value => value + 1)
      setSelectedDay(memory.date); setMonth(memory.date.slice(0, 7) + '-01'); setView('calendar')
      setNotice('这条记忆已经回到日历上。')
    } catch (error) { setTrashError(error instanceof Error ? error.message : '恢复失败，请重试。') }
    finally { setMemoryBusy(false) }
  }

  return <>
    {!open && <button className={`calendar-shortcut ${featured && !loadError ? 'calendar-shortcut--filled' : ''}`} onClick={() => eventBus.emit('OPEN_CALENDAR', {})} aria-label="打开记忆日历">
      <span className="calendar-shortcut-mobile"><HolidayIcon icon="book" size={20} /><span>记忆日历</span></span>
      {featured && !loadError ? <CountdownCard holiday={featured.item} today={today} compact /> : <><HolidayIcon icon="book" size={22} /><span>记忆日历<small>{loadError ? '轻点重试，找回小日子' : '留住日子，也收藏期待'}</small></span><span aria-hidden="true">↗</span></>}
    </button>}
    {open && <div className="modal-mask calendar-mask" onClick={close}>
      <div ref={dialog} className={`wood-panel calendar-panel px-pop ${winterMode ? 'calendar-panel--winter' : ''}`} role="dialog" aria-modal="true" aria-labelledby="calendar-title" onClick={event => event.stopPropagation()}>
        <header className="calendar-header">
          <div className="px-ribbon" id="calendar-title">
            <PixelIcon name={winterMode ? 'holly' : 'calendar'} size={18} />
            <span>{memoryEditing ? (memoryEditing.id ? '编辑这条记忆' : '记下这一天') : editor ? editId ? '编辑特别的日子' : '收藏特别的日子' : view === 'trash' ? '最近删除' : '小屋挂历'}</span>
          </div>
          <div className="calendar-head-actions">
            {view === 'calendar' && !editor && !memoryEditing && <>
              <button type="button" className="cal-primary calendar-head-new" onClick={() => startEdit()}><span>＋ 新建节日</span></button>
              <button type="button" className="px-btn px-btn-sm calendar-trash-entry" onClick={() => setView('trash')}><span>最近删除</span></button>
            </>}
            <button type="button" className="px-slot calendar-close" onClick={close} disabled={busy || memoryBusy} aria-label="关闭记忆日历"><PixelIcon name="close" size={18} /></button>
          </div>
        </header>
        {memoryEditing ? <MemoryEditor
          draft={memoryEditing}
          busy={memoryBusy}
          error={memoryError}
          conflict={conflict}
          onField={patchMemory}
          onDate={date => patchMemory({ date })}
          onAddFiles={addMemoryFiles}
          onRetryPhoto={retryPhoto}
          onRemovePhoto={removePhoto}
          onMovePhoto={movePhoto}
          onLoadLatest={loadConflictLatest}
          onSubmit={saveMemory}
          onCancel={cancelMemoryEdit}
        /> : editor ? <form onSubmit={save} className="holiday-editor">
          <fieldset disabled={busy} className="editor-fields">
            <div className="editor-section-title"><span>01</span><h3>这一天，值得一个名字</h3></div>
            {!editId && <div className="holiday-presets" aria-label="节日快捷模板">{PRESETS.map(preset => <button type="button" key={preset.label} onClick={() => setDraft(value => ({ ...value, name: preset.name, icon: preset.icon, color: preset.color, style: preset.style, repeat: preset.repeat }))}>
              <HolidayIcon icon={preset.icon} size={17} />{preset.label}</button>)}</div>}
            <label className="cal-field">节日名称<input name="holiday-name" value={draft.name} maxLength={60} required placeholder="例如：第一次说喜欢你" onChange={e => setDraft(value => ({ ...value, name: e.target.value }))} /></label>
            <div className="cal-field-row"><HolidayDateField value={draft.date} onChange={date => setDraft(value => ({ ...value, date }))} />
              <label className="cal-field">如何纪念<select value={draft.repeat} onChange={e => setDraft(value => ({ ...value, repeat: e.target.value as Repeat }))}>{Object.entries(REPEATS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
            <p className="cal-field-hint">使用公历。农历节日请填当年的公历日期，并选「仅此一次」。月末或闰日遇到短月时，按该月最后一天纪念。</p>
            <label className="cal-field">留一句话 <span className="field-optional">选填</span><textarea rows={3} value={draft.note} maxLength={1000} placeholder="想怎么度过这一天，或记住当时的心情…" onChange={e => setDraft(value => ({ ...value, note: e.target.value }))} /></label>
            <div className="editor-section-title"><span>02</span><h3>给它挑一身喜欢的样子</h3></div>
            <div className="picker-label">配色 <span>{THEMES[draft.color].name}</span></div>
            <div className="theme-picker" aria-label="节日配色">{Object.entries(THEMES).map(([key, theme]) => <button type="button" key={key} aria-pressed={draft.color === key} aria-label={theme.name} title={theme.name} style={themeVars(key)} onClick={() => setDraft(value => ({ ...value, color: key as ThemeId }))}><span>{draft.color === key ? <PixelIcon name="check" size={14} /> : ''}</span><small>{theme.name}</small></button>)}</div>
            <div className="picker-label">图标 <span>{ICONS[draft.icon]}</span></div>
            <div className="icon-picker" aria-label="节日图标">{Object.entries(ICONS).map(([key, label]) => <button type="button" key={key} aria-label={label} title={label} aria-pressed={draft.icon === key} onClick={() => setDraft(value => ({ ...value, icon: key as IconId }))}><HolidayIcon icon={key} size={23} /><small>{label}</small></button>)}</div>
            <div className="picker-label">倒数卡样式</div>
            <div className="style-picker" aria-label="倒数卡样式">{Object.entries(STYLES).map(([key, label]) => <button type="button" key={key} aria-pressed={draft.style === key} onClick={() => setDraft(value => ({ ...value, style: key as StyleId }))}><span className={`style-swatch style-swatch--${key}`} />{label}</button>)}</div>
            <label className="cal-pin"><input type="checkbox" checked={draft.pinned} onChange={e => setDraft(value => ({ ...value, pinned: e.target.checked }))} /><span>把这一天放在岛上倒数面板<small>只置顶一个日子；不置顶时显示最近的节日。</small></span></label>
          </fieldset>
          <aside className="editor-preview"><p className="editor-preview-eyebrow">撕页倒数预览</p><h3>我们的期待，长这样</h3><CountdownCard holiday={draft} today={today} /><p className="preview-note">配色和图标也会同步到挂历里的这一天。</p></aside>
          <footer className="editor-footer">{actionError && <p className="form-error" role="alert">{actionError}</p>}<button type="button" className="cal-secondary" onClick={cancelEdit} disabled={busy}>返回月历</button><button type="submit" className="cal-primary" disabled={busy}>{busy ? '正在保存…' : editId ? '保存修改' : '把这一天记下来'}</button></footer>
        </form> : view === 'trash' ? <MemoryTrash
          items={trashItems}
          keepDays={trashKeepDays}
          loading={trashLoading}
          error={trashError}
          busy={memoryBusy}
          onRefresh={() => setRevision(value => value + 1)}
          onRestore={restoreMemory}
          onBack={() => setView('calendar')}
        /> : <>
          {notice && <p className="calendar-notice" role="status">{notice}</p>}
          {loadError && <div className="calendar-error" role="alert">{loadError}<button onClick={() => setRevision(value => value + 1)} className="text-button">重新读取</button></div>}
          {loading && <p className="calendar-loading" role="status">正在翻开挂历…</p>}
          <div className="calendar-layout">
            <WallCalendarMonth
              month={month}
              today={today}
              selectedDay={selectedDay}
              cells={cells}
              items={items}
              monthMemories={monthMemories}
              memoriesError={memoriesError}
              winterMode={winterMode}
              anniv180Day={anniv180Day}
              onChangeMonth={setMonth}
              onSelectDay={selectDay}
              onRetryMemories={() => setRevision(value => value + 1)}
            />
            <CalendarSideJournal
              today={today}
              selectedDay={selectedDay}
              winterMode={winterMode}
              anniv180Day={anniv180Day}
              countdownMode={countdownMode}
              onCountdownMode={setCountdownMode}
              highlighted={highlighted}
              upcoming={upcoming}
              allItems={items}
              selectedItems={selectedItems}
              selectedMemories={selectedMemories}
              busy={busy}
              memoryBusy={memoryBusy}
              deleteId={deleteId}
              deletingMemory={deletingMemory}
              actionError={actionError}
              onSelectDay={selectDay}
              onFocusHoliday={id => setHighlightId(id)}
              onStartEditHoliday={startEdit}
              onDeleteHolidayPrompt={id => { setDeleteId(id); setActionError('') }}
              onDeleteHolidayConfirm={remove}
              onStartEditMemory={startMemoryEdit}
              onDeleteMemoryPrompt={memory => { setDeletingMemory(memory); setActionError('') }}
              onDeleteMemoryConfirm={removeMemory}
              onOpenPhoto={(memory, index) => setViewer({ memoryId: memory.id, index })}
            />
          </div>
        </>}
        <div className="calendar-colophon"><span>小屋墙上的双人挂历</span><PixelIcon name={winterMode ? 'holly' : 'sparkles'} size={16} /><span>把日子一页页过成喜欢的样子</span></div>
      </div>
    </div>}
    {open && discard && <div className="modal-mask calendar-confirm-mask" onClick={() => setDiscard(null)}>
      <div
        ref={confirmDialog}
        className="wood-panel calendar-confirm-dialog px-pop"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="calendar-confirm-title"
        onClick={event => event.stopPropagation()}
      >
        <header className="calendar-confirm-head">
          <div className="px-ribbon" id="calendar-confirm-title">
            <HolidayIcon icon="letter" size={16} />
            <span>还有没保存的心意</span>
          </div>
          <button
            type="button"
            className="px-slot calendar-close"
            onClick={() => setDiscard(null)}
            aria-label="关闭提示并继续编辑"
          >
            <PixelIcon name="close" size={18} />
          </button>
        </header>
        <div className="calendar-confirm-body">
          <p>离开会放弃这次编辑，已保存的节日与记忆不受影响。</p>
          <div className="calendar-confirm-actions">
            <button type="button" className="cal-primary" onClick={() => setDiscard(null)}>继续编辑</button>
            <button type="button" className="cal-secondary" onClick={() => {
              const destination = discard
              setDiscard(null)
              if (destination === 'close') {
                forceCloseCalendar()
              } else {
                setEditor(false)
                if (memoryEditing) closeMemoryEdit()
              }
            }}>放弃编辑</button>
          </div>
        </div>
      </div>
    </div>}
    {viewerMemory && viewer && <PhotoViewer
      memory={viewerMemory}
      index={Math.min(viewer.index, viewerMemory.attachments.length - 1)}
      onIndex={index => setViewer({ memoryId: viewer.memoryId, index })}
      onClose={() => setViewer(null)}
    />}
  </>
}
