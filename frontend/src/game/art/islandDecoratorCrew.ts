import Phaser from 'phaser'
import { DECORATOR_CREW_ATLAS } from '../../visual/artV2'
import { PIXEL_FONT_FAMILY, SCREEN_LABEL_PX, screenTextScale } from '../../visual/screenText'
import type { SeasonMode } from '../../visual/season'

type DwarfRole = 'red' | 'green' | 'gold'

interface DwarfRoutine {
  role: DwarfRole
  homeX: number
  homeY: number
  workX: number
  workY: number
  moveAction: string
  workAction: string
  idleFaceRight: boolean
  periodMs: number
  phaseOffset: number
  lines: readonly string[]
}

interface LiveDwarf {
  spec: DwarfRoutine
  sprite: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.Ellipse
  bubble: Phaser.GameObjects.Container
  bubbleBg: Phaser.GameObjects.Graphics
  bubbleText: Phaser.GameObjects.Text
  bubbleUntil: number
  lineIdx: number
  wasNear: boolean
  lastFrame: string
}

const PREP_CREW: readonly DwarfRoutine[] = [
  {
    role: 'red',
    homeX: 230, homeY: 245,
    workX: 254, workY: 245,
    moveAction: 'carry',
    workAction: 'hammer',
    idleFaceRight: true,
    periodMs: 7400,
    phaseOffset: 0,
    lines: ['屋檐彩灯快挂好啦!', '咚咚咚，再钉紧一点~', '小熊订的礼箱好沉呀!'],
  },
  {
    role: 'green',
    homeX: 266, homeY: 320,
    workX: 277, workY: 320,
    moveAction: 'roll',
    workAction: 'hang',
    idleFaceRight: true,
    periodMs: 6800,
    phaseOffset: 2200,
    lines: ['雪人就差围巾和帽子啦~', '先滚个圆滚滚的雪球!', '圣诞夜要亮晶晶的!'],
  },
  {
    role: 'gold',
    homeX: 294, homeY: 246,
    workX: 312, workY: 246,
    moveAction: 'walk',
    workAction: 'inspect',
    idleFaceRight: false,
    periodMs: 8200,
    phaseOffset: 4100,
    lines: ['对照图纸检查灯串~', '环岛原木提灯排好队!', '快完工啦，期待圣诞夜!'],
  },
  {
    role: 'green',
    homeX: 356, homeY: 192,
    workX: 374, workY: 192,
    moveAction: 'walk',
    workAction: 'hang',
    idleFaceRight: true,
    periodMs: 7600,
    phaseOffset: 1300,
    lines: ['古树上先挂两颗亮晶晶的星!', '踮起脚尖把星星挂稳~', '圣诞夜整棵古树都会发光!'],
  },
  {
    role: 'red',
    homeX: 256, homeY: 356,
    workX: 288, workY: 356,
    moveAction: 'carry',
    workAction: 'hammer',
    idleFaceRight: true,
    periodMs: 8400,
    phaseOffset: 2900,
    lines: ['码头先立好第一根灯柱!', '南岸弯钩灯先试亮两盏~', '雪球烛灯排好队就不怕冷啦!'],
  },
  {
    role: 'gold',
    homeX: 468, homeY: 322,
    workX: 482, workY: 322,
    moveAction: 'walk',
    workAction: 'hammer',
    idleFaceRight: true,
    periodMs: 7800,
    phaseOffset: 5200,
    lines: ['东岸环岛灯线正在接通~', '叮叮咚咚，把灯钩敲牢固!', '圣诞前夜全岛一圈一起亮!'],
  },
]

const XMAS_CREW: readonly DwarfRoutine[] = [
  {
    role: 'red',
    homeX: 336, homeY: 254,
    workX: 350, workY: 254,
    moveAction: 'walk',
    workAction: 'cheer',
    idleFaceRight: true,
    periodMs: 9000,
    phaseOffset: 800,
    lines: ['圣诞快乐! 灯全亮啦~', '这棵户外松树真暖和!', '环岛提灯今晚超浪漫!'],
  },
  {
    role: 'green',
    homeX: 268, homeY: 322,
    workX: 275, workY: 322,
    moveAction: 'walk',
    workAction: 'cheer',
    idleFaceRight: true,
    periodMs: 8600,
    phaseOffset: 3400,
    lines: ['大雪人戴好红围巾啦!', '祝你们冬日温暖顺心~', '看海边的雪球灯在发光!'],
  },
]

/**
 * Animated Phase 3D Builder Dwarf Crew (winter_prep: 3 busy decorators; christmas: 2 cheerful helpers).
 * Renders crisp 1:1 24x24 pixel frames with grounded snow shadows and ArkPixel carved-oak bubbles.
 */
export class IslandDecoratorCrew {
  private dwarfs: LiveDwarf[] = []

  constructor(private scene: Phaser.Scene, season: SeasonMode) {
    if (season !== 'winter_prep' && season !== 'christmas') return
    const specs = season === 'winter_prep' ? PREP_CREW : XMAS_CREW
    for (const spec of specs) {
      this.spawnDwarf(spec)
    }
  }

  private spawnDwarf(spec: DwarfRoutine): void {
    const startFrame = `${spec.role}-${spec.workAction}-0`
    const shadow = this.scene.add.ellipse(spec.homeX, spec.homeY - 1, 11, 4, 0x6486ac, 0.27).setDepth(1)
    const sprite = this.scene.add
      .image(spec.homeX, spec.homeY, DECORATOR_CREW_ATLAS, startFrame)
      .setOrigin(0.5, 22 / 24)
      .setDepth(spec.homeY)
      .setInteractive({ useHandCursor: true })

    const bubbleBg = this.scene.add.graphics()
    const bubbleText = this.scene.add.text(0, 0, '', {
      fontFamily: PIXEL_FONT_FAMILY,
      fontSize: SCREEN_LABEL_PX,
      color: '#3b2117',
      resolution: 3,
    }).setOrigin(0.5)
    const bubble = this.scene.add
      .container(spec.homeX, spec.homeY - 26, [bubbleBg, bubbleText])
      .setDepth(8600)
      .setVisible(false)
      .setScale(screenTextScale(this.scene.cameras.main.zoom))

    const live: LiveDwarf = {
      spec,
      sprite,
      shadow,
      bubble,
      bubbleBg,
      bubbleText,
      bubbleUntil: 0,
      lineIdx: 0,
      wasNear: false,
      lastFrame: startFrame,
    }

    sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation?.()
      this.showBubble(live, this.scene.time.now, true)
    })

    this.dwarfs.push(live)
  }

  private showBubble(d: LiveDwarf, timeMs: number, advanceLine: boolean): void {
    const text = d.spec.lines[d.lineIdx % d.spec.lines.length]
    if (advanceLine) d.lineIdx = (d.lineIdx + 1) % d.spec.lines.length
    d.bubbleText.setFontFamily(PIXEL_FONT_FAMILY).setText(text)
    const w = Math.ceil(d.bubbleText.width) + 12
    const h = Math.ceil(d.bubbleText.height) + 8
    d.bubbleBg
      .clear()
      .fillStyle(0x52311c)
      .fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4)
      .fillStyle(0xf8e6c2)
      .fillRect(-w / 2, -h / 2, w, h)
      .fillStyle(0x52311c)
      .fillRect(-3, h / 2 + 2, 6, 3)
      .fillStyle(0xf8e6c2)
      .fillRect(-2, h / 2, 4, 3)
    d.bubble.setVisible(true)
    d.bubbleUntil = timeMs + 3400
  }

  syncZoom(zoom: number): void {
    const scale = screenTextScale(zoom)
    for (const d of this.dwarfs) {
      d.bubble.setScale(scale)
      d.bubbleText.setFontFamily(PIXEL_FONT_FAMILY)
    }
  }

  update(timeMs: number, playerX: number, playerY: number, reducedMotion: boolean): void {
    for (const d of this.dwarfs) {
      const s = d.spec
      let x = s.workX
      let y = s.workY
      let action = s.workAction
      let faceRight = s.idleFaceRight

      if (!reducedMotion) {
        const u = ((timeMs + s.phaseOffset) % s.periodMs) / s.periodMs
        if (u < 0.24) {
          const t = u / 0.24
          x = s.homeX + (s.workX - s.homeX) * t
          y = s.homeY + (s.workY - s.homeY) * t
          action = s.moveAction
          faceRight = s.workX >= s.homeX
        } else if (u < 0.68) {
          x = s.workX
          y = s.workY
          action = s.workAction
          faceRight = s.idleFaceRight
        } else if (u < 0.90) {
          const t = (u - 0.68) / 0.22
          x = s.workX + (s.homeX - s.workX) * t
          y = s.workY + (s.homeY - s.workY) * t
          action = s.moveAction
          faceRight = s.homeX >= s.workX
        } else {
          x = s.homeX
          y = s.homeY
          action = s.workAction === 'cheer' ? 'cheer' : 'walk'
          faceRight = s.idleFaceRight
        }
      }

      const rx = Math.round(x)
      const ry = Math.round(y)
      const stepIdx = reducedMotion ? 0 : Math.floor(timeMs / 340) % 2
      const frame = `${s.role}-${action}-${stepIdx}`
      if (frame !== d.lastFrame) {
        d.sprite.setFrame(frame)
        d.lastFrame = frame
      }
      d.sprite.setPosition(rx, ry).setDepth(ry).setFlipX(!faceRight)
      d.shadow.setPosition(rx, ry - 1)
      d.bubble.setPosition(rx, ry - 26)

      // Gentle proximity greeting when player walks right next to a dwarf
      const near = Math.hypot(playerX - rx, playerY - ry) < 34
      if (near && !d.wasNear && timeMs > d.bubbleUntil) {
        this.showBubble(d, timeMs, true)
      }
      d.wasNear = near
      if (d.bubble.visible && timeMs > d.bubbleUntil) {
        d.bubble.setVisible(false)
      }
    }
  }

  destroy(): void {
    for (const d of this.dwarfs) {
      d.sprite.destroy()
      d.shadow.destroy()
      d.bubble.destroy()
    }
    this.dwarfs = []
  }
}
