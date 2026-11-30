import { useCallback, useEffect, useState } from 'react'
import {
  fetchCapsuleArchive,
  inspectTreeCapsule,
  retrieveOwnCapsule,
  type CapsuleArchiveResponse,
  type CapsuleInspectResult,
  type CapsuleItem,
} from '../../capsules/types'
import { eventBus, type Phase } from '../../game/EventBus'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { PixelIcon } from '../PixelIcon'
import { CapsuleArchiveView } from './CapsuleArchiveView'
import { CapsuleBoxPreview } from './CapsuleBoxPreview'
import { CapsuleBuryForm } from './CapsuleBuryForm'
import {
  CapsuleCeremonyOverlay,
  type CapsuleCeremonySpec,
} from './CapsuleCeremonyOverlay'
import { PATINA_COPY } from './capsuleCeremonyArt'
import { fallbackIslandPhase, loadCeremonyAssets } from './ceremonyAssets'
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
  const [buryDirty, setBuryDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [sessionId, setSessionId] = useState(0)
  const [islandPhase, setIslandPhase] = useState<Phase>(() => fallbackIslandPhase())
  const [ceremony, setCeremony] = useState<{
    spec: CapsuleCeremonySpec
    after: 'close' | 'reveal'
    whisper?: string
  } | null>(null)

  useEffect(() => {
    const onDayTick = ({ phase }: { phase: Phase }) => {
      setIslandPhase(phase)
    }
    eventBus.on('DAY_TICK', onDayTick)
    return () => {
      eventBus.off('DAY_TICK', onDayTick)
    }
  }, [])

  useEffect(() => {
    if (open) void loadCeremonyAssets()
  }, [open])

  const handleBuryDirtyChange = useCallback((dirty: boolean) => {
    setBuryDirty(dirty)
    if (!dirty) {
      setConfirmDiscard(false)
    }
  }, [])

  const loadArchive = useCallback(() => {
    setArchiveLoading(true)
    setArchiveError('')
    fetchCapsuleArchive()
      .then((res) => setArchive(res))
      .catch((err) => setArchiveError(err instanceof Error ? err.message : '无法读取时光匣'))
      .finally(() => setArchiveLoading(false))
  }, [])

  const runInspect = useCallback(
    (treeId: string, opts: { openOwn?: boolean; confirmOpen?: boolean } = {}) => {
      setInspecting(true)
      setInspectError('')
      setConfirmRetrieve(false)
      inspectTreeCapsule(treeId, opts)
        .then((res) => {
          setInspectRes(res)
          if (res.status === 'opened') {
            onFieldRefresh()
            loadArchive()
            if (res.just_opened) {
              setCeremony({
                spec: {
                  mode: 'unpack',
                  treeName: res.capsule.tree_name,
                  patina: res.capsule.patina_stage,
                  marker: res.capsule.marker_style,
                  unlockMode: res.capsule.unlock_mode,
                  hasNote: Boolean(res.capsule.note),
                  hasPhoto: Boolean(res.capsule.attachment),
                  phase: islandPhase,
                },
                after: 'reveal',
              })
            }
          }
        })
        .catch((err) => setInspectError(err instanceof Error ? err.message : '暂时无法拨开树根'))
        .finally(() => setInspecting(false))
    },
    [islandPhase, loadArchive, onFieldRefresh],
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
      setBuryDirty(false)
      setConfirmDiscard(false)
      setSessionId((n) => n + 1)
      setOpen(true)
      eventBus.emit('PANEL_OPENED', { panel: 'capsule' })
      if (hasMine) {
        setTab('inspect')
        runInspect(treeId)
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
      setBuryDirty(false)
      setConfirmDiscard(false)
      setSessionId((n) => n + 1)
      setTab('inspect')
      setOpen(true)
      eventBus.emit('PANEL_OPENED', { panel: 'capsule' })
      runInspect(treeId)
    }

    eventBus.on('OPEN_CAPSULE_BURY', onBury)
    eventBus.on('OPEN_CAPSULE_INSPECT', onInspect)
    return () => {
      eventBus.off('OPEN_CAPSULE_BURY', onBury)
      eventBus.off('OPEN_CAPSULE_INSPECT', onInspect)
    }
  }, [runInspect])

  function forceClose() {
    setConfirmDiscard(false)
    setBuryDirty(false)
    setOpen(false)
    eventBus.emit('PANEL_CLOSED', { panel: 'capsule' })
  }

  const canKeepBuryForm = Boolean(target && !target.hasMine && tab !== 'inspect')

  function requestClose() {
    if (canKeepBuryForm && buryDirty) {
      setConfirmDiscard(true)
      return
    }
    forceClose()
  }

  const dialog = useDialogFocus(open && !ceremony, requestClose)

  function handleBuried(capsule: CapsuleItem) {
    onFieldRefresh()
    setConfirmDiscard(false)
    setBuryDirty(false)
    setOpen(false)
    setCeremony({
      spec: {
        mode: 'pack',
        treeName: capsule.tree_name,
        patina: 'fresh',
        marker: capsule.marker_style,
        unlockMode: capsule.unlock_mode,
        hasNote: Boolean(capsule.note),
        hasPhoto: Boolean(capsule.attachment),
        phase: islandPhase,
      },
      after: 'close',
      whisper: `已在「${capsule.tree_name}」树根下悄悄埋好了时间胶囊`,
    })
  }

  function handleCeremonyComplete() {
    const current = ceremony
    setCeremony(null)
    if (current?.after === 'close') {
      if (current.whisper) eventBus.emit('TREE_WHISPER', { text: current.whisper })
      eventBus.emit('PANEL_CLOSED', { panel: 'capsule' })
    }
  }

  async function handleRetrieveMine(id: number) {
    if (busyAction) return
    setBusyAction(true)
    setInspectError('')
    try {
      await retrieveOwnCapsule(id)
      onFieldRefresh()
      forceClose()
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

  if (ceremony) {
    return <CapsuleCeremonyOverlay spec={ceremony.spec} onComplete={handleCeremonyComplete} />
  }

  if (!open || !target) return null

  const title =
    tab === 'archive'
      ? '树下时光匣'
      : tab === 'inspect'
        ? inspectRes?.status === 'locked'
          ? '封存的小铁盒'
          : inspectRes?.status === 'ready_to_open'
            ? '树根下的小铁盒'
            : inspectRes?.status === 'mine_waiting'
              ? '树下已埋的胶囊'
              : '发现时间胶囊'
        : '埋藏时间胶囊'

  return (
    <div className="modal-mask" onClick={requestClose}>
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
          <button
            type="button"
            className="px-slot"
            onClick={requestClose}
            aria-label="关上时间胶囊面板"
          >
            <PixelIcon name="close" size={18} />
          </button>
        </div>

        {confirmDiscard && canKeepBuryForm && (
          <div className="cap-confirm-bar" role="alert">
            <span className="cap-confirm-text">字条或照片还没埋下去，要放弃当前内容吗？</span>
            <div className="cap-confirm-actions">
              <button
                type="button"
                className="px-btn px-btn-accent px-btn-sm"
                onClick={() => {
                  setConfirmDiscard(false)
                  setTab('bury')
                }}
              >
                继续编辑
              </button>
              <button type="button" className="text-button" onClick={forceClose}>
                确认放弃
              </button>
            </div>
          </div>
        )}

        {(tab === 'bury' || tab === 'archive' || inspectRes?.status === 'mine_waiting') && (
          <div className="cap-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab !== 'archive'}
              className={`cap-tab${tab !== 'archive' ? ' is-active' : ''}`}
              onClick={() => {
                setConfirmDiscard(false)
                if (target.hasMine) {
                  setTab('inspect')
                  if (!inspectRes) runInspect(target.treeId)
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
              onClick={() => {
                setConfirmDiscard(false)
                switchToArchive()
              }}
            >
              已开启的时光匣
            </button>
          </div>
        )}

        {canKeepBuryForm && (
          <CapsuleBuryForm
            key={`${sessionId}-${target.treeId}`}
            treeId={target.treeId}
            treeName={target.treeName}
            hidden={tab !== 'bury'}
            onDirtyChange={handleBuryDirtyChange}
            onBuried={handleBuried}
            onSurpriseHit={() => {
              setBuryDirty(false)
              setConfirmDiscard(false)
              setTarget((prev) => (prev ? { ...prev, viaDig: true } : prev))
              setTab('inspect')
              runInspect(target.treeId)
            }}
            onCancel={requestClose}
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
            onClose={requestClose}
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

            {!inspecting && inspectRes?.status === 'ready_to_open' && (
              <div className="cap-sealed-box">
                <span className="cap-card-title">
                  {target.viaDig
                    ? `铲尖在「${inspectRes.tree_name}」下碰到了一个小铁盒`
                    : `你在「${inspectRes.tree_name}」树根下发现了一个小铁盒`}
                </span>
                <CapsuleBoxPreview
                  patina={inspectRes.patina_stage}
                  locked={false}
                  marker={inspectRes.marker_style}
                  phase={islandPhase}
                />
                <p className="cap-note-body">
                  {PATINA_COPY[inspectRes.patina_stage].desc}里面藏着一份留给偶遇时刻的心意，要现在轻轻打开它吗？
                </p>
                <div className="cap-actions">
                  <button
                    type="button"
                    className="px-btn px-btn-sm"
                    onClick={forceClose}
                  >
                    先盖回泥土
                  </button>
                  <button
                    type="button"
                    className="px-btn px-btn-accent px-btn-sm"
                    disabled={inspecting}
                    onClick={() => runInspect(target.treeId, { confirmOpen: true })}
                  >
                    轻轻打开它
                  </button>
                </div>
              </div>
            )}

            {!inspecting && inspectRes?.status === 'locked' && (
              <div className="cap-sealed-box">
                <span className="cap-card-title">
                  {target.viaDig
                    ? `铲尖在「${inspectRes.tree_name}」下碰到了一个小铁盒`
                    : `你在「${inspectRes.tree_name}」下摸到一个封好的小铁盒`}
                </span>
                <CapsuleBoxPreview
                  patina={inspectRes.patina_stage}
                  locked
                  marker={inspectRes.marker_style}
                  phase={islandPhase}
                />
                <span className="cap-sealed-date">
                  约定开启日：{inspectRes.unlock_date}（还差 {inspectRes.days_left} 天）
                </span>
                <p className="cap-note-body">
                  {PATINA_COPY[inspectRes.patina_stage].desc}盒盖还锁得紧紧的，先轻轻把泥土盖回原样吧，等那天再来亲手挖开它。
                </p>
                <div className="cap-actions">
                  <button
                    type="button"
                    className="px-btn px-btn-accent px-btn-sm"
                    onClick={forceClose}
                  >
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
                  <button
                    type="button"
                    className="px-btn px-btn-accent px-btn-sm"
                    onClick={forceClose}
                  >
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
                    <div className="cap-confirm-bar" role="alert">
                      <span className="cap-confirm-text">
                        取出后这颗未开启的胶囊会直接清除，不会保留在时光匣里，确认取出吗？
                      </span>
                      <div className="cap-confirm-actions">
                        <button
                          type="button"
                          className="px-btn px-btn-sm"
                          disabled={busyAction}
                          onClick={() => handleRetrieveMine(inspectRes.capsule.id)}
                        >
                          {busyAction ? '清除中…' : '确认清除'}
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setConfirmRetrieve(false)}
                        >
                          先留着
                        </button>
                      </div>
                    </div>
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
                          onClick={() => runInspect(target.treeId, { openOwn: true })}
                        >
                          日期已到 · 亲手开启
                        </button>
                      )}
                      <button
                        type="button"
                        className="px-btn px-btn-accent px-btn-sm"
                        onClick={forceClose}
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
