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

interface ActiveBubble {
  container: Phaser.GameObjects.Container
  bg: Phaser.GameObjects.Graphics
  label: Phaser.GameObjects.Text
  isMine: boolean
  timer?: Phaser.Time.TimerEvent
  fadeTween?: Phaser.Tweens.Tween
  popTween?: Phaser.Tweens.Tween
}

const MAX_LINES = 2
const MAX_LINE_UNITS = 16
const HOLD_MS = 6500

/** 按全角/半角宽度把短聊文字轻柔折成最多 2 行，超长优雅截断。 */
function formatBubbleCopy(raw: string, hasImage?: boolean): string {
  const clean = raw.replace(/\s+/g, ' ').trim()
  const base = clean ? (hasImage ? `${clean} [图]` : clean) : hasImage ? '[发来一张截图]' : ''
  if (!base) return ''

  const lines: string[] = []
  let cur = ''
  let units = 0
  let truncated = false

  for (const ch of Array.from(base)) {
    const w = ch.charCodeAt(0) > 127 ? 2 : 1
    if (units + w > MAX_LINE_UNITS) {
      if (lines.length + 1 >= MAX_LINES) {
        truncated = true
        break
      }
      lines.push(cur)
      cur = ch
      units = w
    } else {
      cur += ch
      units += w
    }
  }
  if (cur) lines.push(cur)
  if (truncated && lines.length > 0) {
    const last = Array.from(lines[lines.length - 1])
    if (last.length > 1) last.pop()
    lines[lines.length - 1] = `${last.join('')}…`
  }
  return lines.join('\n')
}

/**
 * 阁楼书房人物像素「吐云」对话气泡：
 * 16-bit 雕花橡木像素边框 + 暖象牙/淡松青纸面 + 阶梯像素小尖尾，
 * 自动避让左右画布边界，支持桌面与移动端同步显示。
 */
export class StudySpeechBubbles {
  private readonly scene: Phaser.Scene
  private readonly bubbles = new Map<StudyAccount, ActiveBubble>()
  private readonly onVisibilityChange: () => void
  private zoom = 2
  private reducedMotion = false

  constructor(scene: Phaser.Scene, onVisibilityChange: () => void) {
    this.scene = scene
    this.onVisibilityChange = onVisibilityChange
  }

  isShowing(account: StudyAccount): boolean {
    const item = this.bubbles.get(account)
    return Boolean(item && item.container.visible && item.container.alpha > 0.05)
  }

  setZoom(zoom: number, reducedMotion: boolean): void {
    this.zoom = Math.max(1, zoom)
    this.reducedMotion = reducedMotion
    const scale = screenTextScale(this.zoom)
    const px = this.zoom >= 2.2 ? '14px' : '12px'
    this.bubbles.forEach((item, acc) => {
      item.label.setFontSize(px).setScale(scale)
      if (item.container.visible) {
        this.layoutBubble(acc, item)
      }
    })
  }

  show(payload: StudySpeechPayload): void {
    const copy = formatBubbleCopy(payload.text, payload.hasImage)
    if (!copy) return

    const acc = payload.sender
    let item = this.bubbles.get(acc)
    if (!item) {
      const container = this.scene.add.container(0, 0).setDepth(38)
      const bg = this.scene.add.graphics()
      const label = this.scene.add.text(0, 0, '', {
        fontFamily: PIXEL_FONT_FAMILY,
        fontSize: this.zoom >= 2.2 ? '14px' : '12px',
        color: '#3b2117',
        align: 'center',
        lineSpacing: 3,
        resolution: 3,
      }).setOrigin(0.5, 0.5)
      container.add([bg, label])
      item = { container, bg, label, isMine: Boolean(payload.isMine) }
      this.bubbles.set(acc, item)
    }

    item.timer?.remove(false)
    item.fadeTween?.stop()
    item.popTween?.stop()
    item.isMine = Boolean(payload.isMine)

    item.label.setFontSize(this.zoom >= 2.2 ? '14px' : '12px').setScale(screenTextScale(this.zoom))
    item.label.setText(copy)
    this.layoutBubble(acc, item)

    const targetY = item.container.y
    item.container.setVisible(true).setAlpha(1)
    if (!this.reducedMotion) {
      item.container.setY(targetY + 4).setAlpha(0.15)
      item.popTween = this.scene.tweens.add({
        targets: item.container,
        y: targetY,
        alpha: 1,
        duration: 180,
        ease: 'Stepped',
        easeParams: [3],
      })
    }

    this.onVisibilityChange()

    item.timer = this.scene.time.delayedCall(HOLD_MS, () => {
      if (!item) return
      if (this.reducedMotion) {
        item.container.setVisible(false)
        this.onVisibilityChange()
        return
      }
      item.fadeTween = this.scene.tweens.add({
        targets: item.container,
        y: targetY - 4,
        alpha: 0,
        duration: 320,
        ease: 'Sine.easeOut',
        onComplete: () => {
          item?.container.setVisible(false)
          this.onVisibilityChange()
        },
      })
    })
  }

  private layoutBubble(acc: StudyAccount, item: ActiveBubble): void {
    const seatIdx = acc === 'bear' ? 0 : 1
    const seatX = STUDY_LAYOUT.seats[seatIdx]
    const padX = Math.max(4, Math.round(10 / this.zoom))
    const padY = Math.max(3, Math.round(7 / this.zoom))
    const minW = Math.max(26, Math.round(54 / this.zoom))
    const minH = Math.max(12, Math.round(24 / this.zoom))
    const textW = Math.ceil(item.label.displayWidth)
    const textH = Math.ceil(item.label.displayHeight)
    const boxW = Math.max(minW, Math.min(126, textW + padX * 2))
    const boxH = Math.max(minH, textH + padY * 2)

    // 锚点落在小人头顶上方，并温和向窗中偏移防边缘裁切
    const minCx = 50 + boxW / 2
    const maxCx = 270 - boxW / 2
    const cx = Math.round(Math.max(minCx, Math.min(maxCx, seatX + (seatIdx === 0 ? -4 : 4))))
    const cy = Math.round(STUDY_LAYOUT.desk.y - 26 - boxH / 2)
    item.container.setPosition(cx, cy)

    const left = Math.round(-boxW / 2)
    const top = Math.round(-boxH / 2)
    const tailX = Math.round(Math.max(left + 6, Math.min(left + boxW - 10, seatX - cx - 2)))

    const fill = item.isMine ? 0xe7f4ec : 0xfff7e6
    const rim = item.isMine ? 0x3b6b5d : 0x68371d
    const hi = item.isMine ? 0xf6fcf8 : 0xfffdf6
    const shade = item.isMine ? 0xc7e0d2 : 0xe5cca0

    const g = item.bg
    g.clear()
    // 像素实体投影（无模糊，1px 下偏）
    g.fillStyle(0x2b1812, 0.28)
    g.fillRect(left + 1, top + boxH + 1, boxW - 2, 2)
    // 16-bit 像素切角气泡主体
    g.fillStyle(rim, 1)
    g.fillRect(left + 1, top, boxW - 2, boxH)
    g.fillRect(left, top + 1, boxW, boxH - 2)
    // 暖纸内芯
    g.fillStyle(fill, 1)
    g.fillRect(left + 2, top + 2, boxW - 4, boxH - 4)
    g.fillRect(left + 1, top + 2, boxW - 2, boxH - 4)
    // 顶边微高光 & 底边纸厚
    g.fillStyle(hi, 1)
    g.fillRect(left + 2, top + 2, boxW - 4, 1)
    g.fillStyle(shade, 1)
    g.fillRect(left + 2, top + boxH - 3, boxW - 4, 1)
    // 阶梯像素吐云小尖尾（指向说话的小人）
    g.fillStyle(rim, 1)
    g.fillRect(tailX - 1, top + boxH - 1, 6, 3)
    g.fillRect(tailX, top + boxH + 2, 4, 2)
    g.fillRect(tailX + 1, top + boxH + 4, 2, 1)
    g.fillStyle(fill, 1)
    g.fillRect(tailX, top + boxH - 2, 4, 3)
    g.fillRect(tailX + 1, top + boxH + 1, 2, 2)

    item.label.setPosition(0, 0)
  }

  destroy(): void {
    this.bubbles.forEach((item) => {
      item.timer?.remove(false)
      item.fadeTween?.stop()
      item.popTween?.stop()
      item.container.destroy()
    })
    this.bubbles.clear()
  }
}
