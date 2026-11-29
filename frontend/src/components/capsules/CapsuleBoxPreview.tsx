import { useEffect, useRef } from 'react'
import type { CapsuleMarkerStyle, CapsulePatinaStage } from '../../capsules/types'
import {
  drawCapsuleBoxPreview,
  PATINA_COPY,
  PREVIEW_H,
  PREVIEW_W,
} from './capsuleCeremonyArt'

interface Props {
  patina: CapsulePatinaStage
  locked: boolean
  marker: CapsuleMarkerStyle
}

export function CapsuleBoxPreview({ patina, locked, marker }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    drawCapsuleBoxPreview(ctx, patina, locked, marker)
  }, [patina, locked, marker])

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
