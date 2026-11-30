import { useEffect, useRef, useState } from 'react'
import type {
  CapsuleMarkerStyle,
  CapsulePatinaStage,
  CapsuleUnlockMode,
} from '../../capsules/types'
import { eventBus, type Phase } from '../../game/EventBus'
import {
  renderPackFrame,
  renderUnpackFrame,
  STAGE_H,
  STAGE_W,
} from './capsuleCeremonyArt'
import { fallbackIslandPhase, loadCeremonyAssets } from './ceremonyAssets'

export interface CapsuleCeremonySpec {
  mode: 'pack' | 'unpack'
  treeName: string
  patina: CapsulePatinaStage
  marker: CapsuleMarkerStyle
  unlockMode: CapsuleUnlockMode
  hasNote: boolean
  hasPhoto: boolean
  phase?: Phase
}

interface Props {
  spec: CapsuleCeremonySpec
  onComplete: () => void
}

function captionFor(spec: CapsuleCeremonySpec, progress: number): string {
  if (spec.mode === 'pack') {
    if (progress < 0.35) return '轻轻装进此刻的心意……'
    if (progress < 0.58) {
      return spec.unlockMode === 'scheduled' ? '合盖落锁，封存给约定的那天……' : '合盖封缄，按下暖红火漆……'
    }
    if (progress < 0.84) return `在「${spec.treeName}」树根下覆上新土……`
    return `已在「${spec.treeName}」树根下悄悄藏好此刻`
  }
  if (progress < 0.3) return `拨开「${spec.treeName}」树根下的泥土……`
  if (progress < 0.52) return '拂去盒面浮尘，轻启封扣……'
  if (progress < 0.8) return '盒盖轻启，暖光与旧日心意缓缓浮起……'
  return `来自「${spec.treeName}」树根下的一份旧日心意`
}

export function CapsuleCeremonyOverlay({ spec, onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const doneRef = useRef(false)
  const sfxFiredRef = useRef(false)
  const mountedAtRef = useRef(0)
  const onCompleteRef = useRef(onComplete)
  const [caption, setCaption] = useState(() => captionFor(spec, 0))
  const [fadingOut, setFadingOut] = useState(false)

  onCompleteRef.current = onComplete

  useEffect(() => {
    doneRef.current = false
    sfxFiredRef.current = false
    mountedAtRef.current = performance.now()
    setFadingOut(false)
    setCaption(captionFor(spec, 0))

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const durationMs = reduced ? 700 : spec.mode === 'pack' ? 3000 : 3200
    const sfxBeat = spec.mode === 'pack' ? 0.39 : 0.49
    const sfxKind = spec.mode === 'pack' ? 'seal' : 'unbox'

    let rafId = 0
    let lastCaption = ''
    let cancelled = false

    const finish = () => {
      if (doneRef.current) return
      doneRef.current = true
      cancelAnimationFrame(rafId)
      onCompleteRef.current()
    }

    const frameOpts = {
      patina: spec.patina,
      marker: spec.marker,
      unlockMode: spec.unlockMode,
      hasNote: spec.hasNote,
      hasPhoto: spec.hasPhoto,
      phase: spec.phase ?? fallbackIslandPhase(),
    }

    let start = performance.now()
    const step = (now: number) => {
      if (doneRef.current || cancelled) return
      const elapsed = now - start
      const rawT = Math.min(1, elapsed / durationMs)
      const renderT = reduced ? (spec.mode === 'pack' ? 0.88 : 0.88) : rawT
      const animSec = elapsed / 1000

      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        if (spec.mode === 'pack') renderPackFrame(ctx, renderT, frameOpts, animSec)
        else renderUnpackFrame(ctx, renderT, frameOpts, animSec)
      }

      if (!sfxFiredRef.current && (reduced || rawT >= sfxBeat)) {
        sfxFiredRef.current = true
        eventBus.emit('TREE_SFX', { kind: sfxKind })
      }

      const nextCaption = captionFor(spec, reduced ? 0.92 : rawT)
      if (nextCaption !== lastCaption) {
        lastCaption = nextCaption
        setCaption(nextCaption)
      }

      if (rawT >= 0.91) setFadingOut(true)
      if (rawT >= 1) {
        finish()
        return
      }
      rafId = requestAnimationFrame(step)
    }

    // 先确保分层 PNG 图层就绪（已缓存时同步完成，未缓存仅几毫秒），避免首帧闪空
    void loadCeremonyAssets().then(() => {
      if (doneRef.current || cancelled) return
      start = performance.now()
      rafId = requestAnimationFrame(step)
    })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        finish()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)

    return () => {
      cancelled = true
      doneRef.current = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [spec])

  function handleSkip() {
    if (performance.now() - mountedAtRef.current < 180) return
    if (doneRef.current) return
    doneRef.current = true
    onCompleteRef.current()
  }

  return (
    <div
      className={`cap-ceremony-veil${fadingOut ? ' is-fading' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={spec.mode === 'pack' ? '时间胶囊封存仪式' : '时间胶囊开启仪式'}
      onClick={handleSkip}
    >
      <div className="cap-ceremony-stage">
        <div className="cap-ceremony-frame">
          <canvas
            ref={canvasRef}
            width={STAGE_W}
            height={STAGE_H}
            className="cap-ceremony-canvas"
          />
        </div>
        <p className="cap-ceremony-caption">{caption}</p>
      </div>
      <button
        type="button"
        className="cap-ceremony-skip"
        onClick={(e) => {
          e.stopPropagation()
          handleSkip()
        }}
      >
        点击或按 Esc 跳过
      </button>
    </div>
  )
}
