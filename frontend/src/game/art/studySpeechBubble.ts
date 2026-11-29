import Phaser from 'phaser'
import { PIXEL_FONT_FAMILY, screenTextScale } from '../../visual/screenText'
import type { StudyAccount } from '../../study/types'
import { STUDY_LAYOUT } from './studyLayout'

export interface StudySpeechPayload {
  sender: StudyAccount
  text: string
  hasImage?: boolean
  isMine?: boolean
}

interface ActiveWhisper {
  label: Phaser.GameObjects.Text
  isMine: boolean
  timer?: Phaser.Time.TimerEvent
  fadeTween?: Phaser.Tweens.Tween
  popTween?: Phaser.Tweens.Tween
}

const MAX_LINE_UNITS = 24
const HOLD_MS = 5800
/** 坐姿角色素材 32×32（originY=29/32, actorY=192），头顶约在 y=166..167，浮字底边紧贴 y=161。 */
const WHISPER_REST_Y = STUDY_LAYOUT.actorY - 31

/** 压缩为紧致单行轻语（约 12 个汉字宽），超长温和省略。 */
function formatWhisperCopy(raw: string, hasImage?: boolean): string {
  const clean = raw.replace(/\s+/g, ' ').trim()
  const base = clean ? (hasImage ? `${clean} [图]` : clean) : hasImage ? '[发来一张截图]' : ''
  if (!base) return ''

  let out = ''
  let units = 0
  let truncated = false
  for (const ch of Array.from(base)) {
    const w = ch.charCodeAt(0) > 127 ? 2 : 1
    if (units + w > MAX_LINE_UNITS) {
      truncated = true
      break
    }
    out += ch
    units += w
  }
  if (truncated) {
    const chars = Array.from(out)
    if (chars.length > 1) chars.pop()
    return `${chars.join('')}…`
  }
  return out
}

/**
 * 阁楼书房人物头顶「纯像素轻语浮字」：
 * 无厚重气泡框，不遮挡海景窗与台灯光影；
 * 使用 ArkPixel 暖象牙/柔薄荷字色配深橡木像素描边，昼夜清晰通透。
 */
export class StudySpeechBubbles {
  private readonly scene: Phaser.Scene
  private readonly whispers = new Map<StudyAccount, ActiveWhisper>()
  private readonly anchors = new Map<StudyAccount, { x: number; y: number }>()
  private readonly onVisibilityChange: () => void
  private zoom = 2
  private reducedMotion = false

  constructor(scene: Phaser.Scene, onVisibilityChange: () => void) {
    this.scene = scene
    this.onVisibilityChange = onVisibilityChange
  }

  setAnchor(account: StudyAccount, x: number, y: number): void {
    this.anchors.set(account, { x, y })
    const item = this.whispers.get(account)
    if (item && item.label.visible && !item.popTween?.isPlaying() && !item.fadeTween?.isPlaying()) {
      this.placeWhisper(account, item)
    }
  }

  isShowing(account: StudyAccount): boolean {
    const item = this.whispers.get(account)
    return Boolean(item && item.label.visible && item.label.alpha > 0.05)
  }

  setZoom(zoom: number, reducedMotion: boolean): void {
    this.zoom = Math.max(1, zoom)
    this.reducedMotion = reducedMotion
    const scale = screenTextScale(this.zoom)
    const px = this.zoom >= 2.2 ? '14px' : '12px'
    this.whispers.forEach((item, acc) => {
      item.label.setFontSize(px).setScale(scale)
      if (item.label.visible) {
        this.placeWhisper(acc, item)
      }
    })
  }

  show(payload: StudySpeechPayload): void {
    const copy = formatWhisperCopy(payload.text, payload.hasImage)
    if (!copy) return

    const acc = payload.sender
    const isMine = Boolean(payload.isMine)
    const fontSize = this.zoom >= 2.2 ? '14px' : '12px'
    const fill = isMine ? '#dff7e8' : '#fff7e2'

    let item = this.whispers.get(acc)
    if (!item) {
      const label = this.scene.add.text(0, WHISPER_REST_Y, '', {
        fontFamily: PIXEL_FONT_FAMILY,
        fontSize,
        color: fill,
        stroke: '#2b1812',
        strokeThickness: 4,
        align: 'center',
        resolution: 3,
      })
        .setShadow(0, 2, '#2b1812', 0, false, true)
        .setOrigin(0.5, 1)
        .setDepth(38)
      item = { label, isMine }
      this.whispers.set(acc, item)
    }

    item.timer?.remove(false)
    item.fadeTween?.stop()
    item.popTween?.stop()
    item.isMine = isMine

    item.label
      .setFontSize(fontSize)
      .setColor(fill)
      .setScale(screenTextScale(this.zoom))
      .setText(copy)
    this.placeWhisper(acc, item)

    const restY = this.anchorY(acc)
    item.label.setVisible(true).setAlpha(1)
    if (!this.reducedMotion) {
      item.label.setY(restY + 4).setAlpha(0)
      item.popTween = this.scene.tweens.add({
        targets: item.label,
        y: restY,
        alpha: 1,
        duration: 240,
        ease: 'Sine.easeOut',
      })
    }

    this.onVisibilityChange()

    item.timer = this.scene.time.delayedCall(HOLD_MS, () => {
      if (!item) return
      if (this.reducedMotion) {
        item.label.setVisible(false)
        this.onVisibilityChange()
        return
      }
      const curY = this.anchorY(acc)
      item.fadeTween = this.scene.tweens.add({
        targets: item.label,
        y: curY - 6,
        alpha: 0,
        duration: 520,
        ease: 'Sine.easeOut',
        onComplete: () => {
          item?.label.setVisible(false)
          this.onVisibilityChange()
        },
      })
    })
  }

  private anchorY(acc: StudyAccount): number {
    const custom = this.anchors.get(acc)
    return custom ? Math.round(custom.y - 31) : WHISPER_REST_Y
  }

  private placeWhisper(acc: StudyAccount, item: ActiveWhisper): void {
    const seatIdx = acc === 'bear' ? 0 : 1
    const baseX = this.anchors.get(acc)?.x ?? STUDY_LAYOUT.seats[seatIdx]
    const halfW = Math.ceil(item.label.displayWidth / 2)
    const minX = 48 + halfW
    const maxX = 272 - halfW
    const x = minX <= maxX ? Math.round(Math.max(minX, Math.min(maxX, baseX))) : STUDY_LAYOUT.cx
    item.label.setPosition(x, this.anchorY(acc))
  }

  destroy(): void {
    this.whispers.forEach((item) => {
      item.timer?.remove(false)
      item.fadeTween?.stop()
      item.popTween?.stop()
      item.label.destroy()
    })
    this.whispers.clear()
  }
}
