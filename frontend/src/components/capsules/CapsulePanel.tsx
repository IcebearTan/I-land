import { useCallback, useEffect, useState } from 'react'
import {
  fetchCapsuleArchive,
  inspectTreeCapsule,
  retrieveOwnCapsule,
  type CapsuleArchiveResponse,
  type CapsuleInspectResult,
} from '../../capsules/types'
import { eventBus } from '../../game/EventBus'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { PixelIcon } from '../PixelIcon'
import { CapsuleArchiveView } from './CapsuleArchiveView'
import { CapsuleBuryForm } from './CapsuleBuryForm'
import './capsules.css'

type PanelTab = 'bury' | 'inspect' | 'archive'

interface ActiveTree {
  treeId: string
  treeName: string
  isAncient: boolean
  hasMine: boolean
  viaDig: boolean
}

function formatDay(iso: string | null): string {
  if (!iso) return ''
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`
  const dt = new Date(utc)
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10)
  return new Date(dt.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

export function CapsulePanel({ onFieldRefresh }: { onFieldRefresh: () => void }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<PanelTab>('bury')
  const [target, setTarget] = useState<ActiveTree | null>(null)
  const [inspecting, setInspecting] = useState(false)
  const [inspectRes, setInspectRes] = useState<CapsuleInspectResult | null>(null)
  const [inspectError, setInspectError] = useState('')
  const [archive, setArchive] = useState<CapsuleArchiveResponse | null>(null)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archiveError, setArchiveError] = useState('')
  const [confirmRetrieve, setConfirmRetrieve] = useState(false)
  const [busyAction, setBusyAction] = useState(false)

  const loadArchive = useCallback(() => {
    setArchiveLoading(true)
    setArchiveError('')
    fetchCapsuleArchive()
      .then((res) => setArchive(res))
      .catch((err) => setArchiveError(err instanceof Error ? err.message : '无法读取时光匣'))
      .finally(() => setArchiveLoading(false))
  }, [])

  const runInspect = useCallback(
    (treeId: string, openOwn = false) => {
      setInspecting(true)
      setInspectError('')
      setConfirmRetrieve(false)
      inspectTreeCapsule(treeId, openOwn)
        .then((res) => {
          setInspectRes(res)
          if (res.status === 'opened') {
            onFieldRefresh()
            loadArchive()
          }
        })
        .catch((err) => setInspectError(err instanceof Error ? err.message : '暂时无法拨开树根'))
        .finally(() => setInspecting(false))
    },
    [loadArchive, onFieldRefresh],
  )

  useEffect(() => {
    const onBury = ({
      treeId,
      treeName,
      isAncient = false,
      hasMine = false,
    }: {
      treeId: string
      treeName: string
      isAncient?: boolean
      hasMine?: boolean
    }) => {
      setTarget({ treeId, treeName, isAncient, hasMine, viaDig: false })
      setInspectRes(null)
      setInspectError('')
      setConfirmRetrieve(false)
      setOpen(true)
      eventBus.emit('PANEL_OPENED', { panel: 'capsule' })
      if (hasMine) {
        setTab('inspect')
        runInspect(treeId, false)
      } else {
        setTab('bury')
      }
    }

    const onInspect = ({
      treeId,
      treeName,
      viaDig = false,
    }: {
      treeId: string
      treeName: string
      viaDig?: boolean
    }) => {
      setTarget({ treeId, treeName, isAncient: treeId === 'ancient-oak', hasMine: false, viaDig })
      setInspectRes(null)
      setInspectError('')
      setConfirmRetrieve(false)
      setTab('inspect')
      setOpen(true)
      eventBus.emit('PANEL_OPENED', { panel: 'capsule' })
      runInspect(treeId, false)
    }

    eventBus.on('OPEN_CAPSULE_BURY', onBury)
    eventBus.on('OPEN_CAPSULE_INSPECT', onInspect)
    return () => {
      eventBus.off('OPEN_CAPSULE_BURY', onBury)
      eventBus.off('OPEN_CAPSULE_INSPECT', onInspect)
    }
  }, [runInspect])

  function close() {
    setOpen(false)
    eventBus.emit('PANEL_CLOSED', { panel: 'capsule' })
  }

  const dialog = useDialogFocus(open, close)

  async function handleRetrieveMine(id: number) {
    if (busyAction) return
    setBusyAction(true)
    setInspectError('')
    try {
      await retrieveOwnCapsule(id)
      onFieldRefresh()
      close()
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : '取回失败，请稍后再试')
    } finally {
      setBusyAction(false)
    }
  }

  function switchToArchive() {
    setTab('archive')
    loadArchive()
  }

  if (!open || !target) return null

  const title =
    tab === 'archive'
      ? '树下时光匣'
      : tab === 'inspect'
        ? inspectRes?.status === 'locked'
          ? '封存的小铁盒'
          : inspectRes?.status === 'mine_waiting'
            ? '树下已埋的胶囊'
            : '发现时间胶囊'
        : '埋藏时间胶囊'

  return (
    <div className="modal-mask" onClick={close}>
      <div
        ref={dialog}
        className="wood-panel modal-panel capsule-panel px-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="capsule-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="px-ribbon" id="capsule-title">
            <PixelIcon name="spark" size={18} />
            <span>{title}</span>
          </div>
          <button type="button" className="px-slot" onClick={close} aria-label="关上时间胶囊面板">
            <PixelIcon name="close" size={18} />
          </button>
        </div>

        {(tab === 'bury' || tab === 'archive' || inspectRes?.status === 'mine_waiting') && (
          <div className="cap-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab !== 'archive'}
              className={`cap-tab${tab !== 'archive' ? ' is-active' : ''}`}
              onClick={() => {
                if (target.hasMine) {
                  setTab('inspect')
                  if (!inspectRes) runInspect(target.treeId, false)
                } else {
                  setTab('bury')
                }
              }}
            >
              {target.hasMine ? '这棵树下的胶囊' : `埋在${target.isAncient ? '古树' : '这棵树'}下`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'archive'}
              className={`cap-tab${tab === 'archive' ? ' is-active' : ''}`}
              onClick={switchToArchive}
            >
              已开启的时光匣
            </button>
          </div>
        )}

        {tab === 'bury' && (
          <CapsuleBuryForm
            treeId={target.treeId}
            treeName={target.treeName}
            onBuried={() => {
              onFieldRefresh()
              eventBus.emit('TREE_WHISPER', {
                text: `已在「${target.treeName}」树根下悄悄埋好了时间胶囊`,
              })
              close()
            }}
            onSurpriseHit={() => {
              setTarget((prev) => (prev ? { ...prev, viaDig: true } : prev))
              setTab('inspect')
              runInspect(target.treeId, false)
            }}
            onCancel={close}
          />
        )}

        {tab === 'archive' && (
          <CapsuleArchiveView
            archive={archive}
            loading={archiveLoading}
            error={archiveError}
            onChanged={() => {
              onFieldRefresh()
              loadArchive()
            }}
            onClose={close}
          />
        )}

        {tab === 'inspect' && (
          <div className="cap-form">
            {inspecting && <p className="cap-empty">正在轻轻拨开树根下的泥土……</p>}
            {inspectError && (
              <p className="form-error" role="alert">
                {inspectError}
              </p>
            )}

            {!inspecting && inspectRes?.status === 'locked' && (
              <div className="cap-sealed-box">
                <span className="cap-card-title">
                  {target.viaDig
                    ? `铲尖在「${inspectRes.tree_name}」下碰到了一个小铁盒`
                    : `你在「${inspectRes.tree_name}」下摸到一个封好的小铁盒`}
                </span>
                <span className="cap-sealed-date">
                  约定开启日：{inspectRes.unlock_date}（还差 {inspectRes.days_left} 天）
                </span>
                <p className="cap-note-body">
                  盒盖锁得紧紧的，先轻轻把泥土盖回原样吧，等那天再来亲手挖开它。
                </p>
                <div className="cap-actions">
                  <button type="button" className="px-btn px-btn-accent px-btn-sm" onClick={close}>
                    轻轻盖回泥土
                  </button>
                </div>
              </div>
            )}

            {!inspecting && inspectRes?.status === 'opened' && (
              <div className="cap-card">
                <div className="cap-card-head">
                  <span className="cap-card-title">
                    {target.viaDig
                      ? `铲尖在「${inspectRes.capsule.tree_name}」下挖出了一颗时间胶囊`
                      : `在「${inspectRes.capsule.tree_name}」树根下挖出了时间胶囊`}
                  </span>
                  <span className="cap-meta">
                    {formatDay(inspectRes.capsule.created_at)} 埋藏
                  </span>
                </div>
                {inspectRes.capsule.note && (
                  <p className="cap-note-body">{inspectRes.capsule.note}</p>
                )}
                {inspectRes.capsule.attachment && (
                  <a
                    href={inspectRes.capsule.attachment.urls.original}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={inspectRes.capsule.attachment.urls.display}
                      alt="时间胶囊照片"
                      className="cap-photo-display"
                    />
                  </a>
                )}
                <span className="cap-meta">
                  由 {inspectRes.capsule.author_display} 埋下 · 已珍藏进时光匣
                </span>
                <div className="cap-actions">
                  <button type="button" className="px-btn px-btn-sm" onClick={switchToArchive}>
                    打开时光匣
                  </button>
                  <button type="button" className="px-btn px-btn-accent px-btn-sm" onClick={close}>
                    收好这份心意
                  </button>
                </div>
              </div>
            )}

            {!inspecting && inspectRes?.status === 'mine_waiting' && (
              <div className="cap-card">
                <div className="cap-card-head">
                  <span className="cap-card-title">{inspectRes.capsule.tree_name}</span>
                  <span className="cap-meta">
                    {formatDay(inspectRes.capsule.created_at)} 埋下 · 静静等待偶遇
                  </span>
                </div>
                {inspectRes.locked && inspectRes.unlock_date && (
                  <span className="cap-sealed-date">
                    约定开启日：{inspectRes.unlock_date}（还有 {inspectRes.days_left} 天）
                  </span>
                )}
                {inspectRes.capsule.note && (
                  <p className="cap-note-body">{inspectRes.capsule.note}</p>
                )}
                {inspectRes.capsule.attachment && (
                  <img
                    src={inspectRes.capsule.attachment.urls.display}
                    alt="已埋藏的时间胶囊照片"
                    className="cap-photo-display"
                  />
                )}
                <div className="cap-actions">
                  {confirmRetrieve ? (
                    <>
                      <span className="cap-meta">确认趁还没被发现轻轻取回吗？</span>
                      <button
                        type="button"
                        className="px-btn px-btn-sm"
                        disabled={busyAction}
                        onClick={() => handleRetrieveMine(inspectRes.capsule.id)}
                      >
                        {busyAction ? '取回中…' : '确认取回'}
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setConfirmRetrieve(false)}
                      >
                        再留着
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setConfirmRetrieve(true)}
                      >
                        轻轻取回
                      </button>
                      {inspectRes.can_open_own && (
                        <button
                          type="button"
                          className="px-btn px-btn-sm"
                          onClick={() => runInspect(target.treeId, true)}
                        >
                          日期已到 · 亲手开启
                        </button>
                      )}
                      <button
                        type="button"
                        className="px-btn px-btn-accent px-btn-sm"
                        onClick={close}
                      >
                        先留在这里
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
