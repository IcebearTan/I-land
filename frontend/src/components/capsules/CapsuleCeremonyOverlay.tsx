import { useEffect, useRef, useState } from 'react'
import type {
  CapsuleMarkerStyle,
  CapsulePatinaStage,
  CapsuleUnlockMode,
} from '../../capsules/types'
import { eventBus } from '../../game/EventBus'
import {
  renderPackFrame,
  renderUnpackFrame,
  STAGE_H,
  STAGE_W,
} from './capsuleCeremonyArt'

export interface CapsuleCeremonySpec {
  mode: 'pack' | 'unpack'
  treeName: string
  patina: CapsulePatinaStage
  marker: CapsuleMarkerStyle
  unlockMode: CapsuleUnlockMode
  hasNote: boolean
  hasPhoto: boolean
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

    const durationMs = reduced ? 650 : spec.mode === 'pack' ? 2600 : 2800
    const sfxBeat = spec.mode === 'pack' ? 0.36 : 0.48
    const sfxKind = spec.mode === 'pack' ? 'seal' : 'unbox'

    let rafId = 0
    let lastCaption = ''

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
    }

    const start = performance.now()
    const step = (now: number) => {
      if (doneRef.current) return
      const elapsed = now - start
      const rawT = Math.min(1, elapsed / durationMs)
      const renderT = reduced ? (spec.mode === 'pack' ? 0.84 : 0.88) : rawT

      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        if (spec.mode === 'pack') renderPackFrame(ctx, renderT, frameOpts)
        else renderUnpackFrame(ctx, renderT, frameOpts)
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

      if (rawT >= 0.9) setFadingOut(true)
      if (rawT >= 1) {
        finish()
        return
      }
      rafId = requestAnimationFrame(step)
    }

    rafId = requestAnimationFrame(step)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        finish()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)

    return () => {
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
