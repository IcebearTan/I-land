import { useEffect, useRef } from 'react'
import type { CapsuleMarkerStyle, CapsulePatinaStage } from '../../capsules/types'
import type { Phase } from '../../game/EventBus'
import {
  drawCapsuleBoxPreview,
  PATINA_COPY,
  PREVIEW_H,
  PREVIEW_W,
} from './capsuleCeremonyArt'
import { fallbackIslandPhase, loadCeremonyAssets } from './ceremonyAssets'

interface Props {
  patina: CapsulePatinaStage
  locked: boolean
  marker: CapsuleMarkerStyle
  phase?: Phase
}

export function CapsuleBoxPreview({ patina, locked, marker, phase }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const resolvedPhase = phase ?? fallbackIslandPhase()

  useEffect(() => {
    let alive = true
    const paint = () => {
      if (!alive) return
      const ctx = canvasRef.current?.getContext('2d')
      if (!ctx) return
      drawCapsuleBoxPreview(ctx, patina, locked, marker, resolvedPhase)
    }
    paint()
    void loadCeremonyAssets().then(paint)
    return () => {
      alive = false
    }
  }, [patina, locked, marker, resolvedPhase])

  const copy = PATINA_COPY[patina]

  return (
    <div className="cap-box-stage">
      <canvas
        ref={canvasRef}
        width={PREVIEW_W}
        height={PREVIEW_H}
        className="cap-box-canvas"
        aria-label={`${copy.badge}像素图`}
      />
      <span className="cap-patina-badge">{copy.badge}</span>
    </div>
  )
}
