import type Phaser from 'phaser'
import { FIXTURE_ART_KEYS, HOME_PROP_KEYS, STUDY_ART_KEYS, STUDY_PROPS_ATLAS, WINTER_SUBSCENE_KEYS } from '../../visual/artV2'
import { getActiveSeason, isWinterSeason } from '../../visual/season'
import { STUDY_LAYOUT, studyNightFactor, type StudyDynamicParams } from './studyLayout'
import { paintStudyWindow, STUDY_WINDOW_KEY } from './studyWindow'
import { SubsceneSnowLayer } from './subsceneSnow'

interface SeatPropSprites {
  lamp: Phaser.GameObjects.Image
  book: Phaser.GameObjects.Image
  mug: Phaser.GameObjects.Image
  steam: Phaser.GameObjects.Image
  chairEmpty: Phaser.GameObjects.Image
  chairFront: Phaser.GameObjects.Image
}

/**
 * 16-bit PNG & Atlas furniture/props layer for the Starlight Study Attic:
 * - Static carved-oak fixtures (rug, hatch, bookshelf, clock, 1F-shared wall sconce, window frame, desk)
 * - Live 4x4 Bayer 3-bay sea window (STUDY_WINDOW_KEY, redrawn only when quantized hour/beat/beacon change)
 * - Zero-scale native 1:1 atlas frames for cat, vase, lamps, open/closed journals, mugs, steam & chairs
 */
export class StudyPropsLayer {
  private readonly rugImg: Phaser.GameObjects.Image
  private readonly deskImg: Phaser.GameObjects.Image
  private readonly catImg: Phaser.GameObjects.Image
  private readonly vaseImg: Phaser.GameObjects.Image
  private readonly seatProps: [SeatPropSprites, SeatPropSprites]
  private readonly windowSnow: SubsceneSnowLayer
  private readonly xmasGarland?: Phaser.GameObjects.Image
  private readonly allObjects: Phaser.GameObjects.GameObject[] = []
  private fixtures: Record<string, string> = {
    desk: 'classic',
    chair: 'classic',
    rug: 'classic',
    desk_gear_bear: 'classic',
    desk_gear_her: 'classic',
  }
  private lastWindowKey = ''

  constructor(private readonly scene: Phaser.Scene) {
    const add = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
      this.allObjects.push(obj)
      return obj
    }

    // 1. Static carved-oak room fixtures (depths 1..6; swappable via applyFixtures)
    this.rugImg = add(scene.add.image(53, 186, STUDY_ART_KEYS.rug).setOrigin(0).setDepth(1))
    add(scene.add.image(267, 230, STUDY_ART_KEYS.hatch).setOrigin(0).setDepth(1))
    add(scene.add.image(13, 68, STUDY_ART_KEYS.bookshelf).setOrigin(0).setDepth(2))
    add(scene.add.image(256, 84, STUDY_ART_KEYS.clock).setOrigin(0).setDepth(2))
    add(scene.add.image(263, 124, HOME_PROP_KEYS.wallSconce).setOrigin(0).setDepth(2))

    // 2. Live 4x4 Bayer panoramic sea window + clipped winter snowfall + carved-oak 3-bay frame & Christmas garland
    const { window: win, seats, lamps } = STUDY_LAYOUT
    add(scene.add.image(win.x, win.y, STUDY_WINDOW_KEY).setOrigin(0).setDepth(3))
    this.windowSnow = new SubsceneSnowLayer(scene, win, 22, 3.5, false)
    this.windowSnow.setVisible(isWinterSeason())
    add(scene.add.image(84, 46, STUDY_ART_KEYS.windowFrame).setOrigin(0).setDepth(4))
    if (scene.textures.exists(WINTER_SUBSCENE_KEYS.studyWindowGarland)) {
      this.xmasGarland = add(
        scene.add
          .image(90, 45, WINTER_SUBSCENE_KEYS.studyWindowGarland)
          .setOrigin(0)
          .setDepth(4.5)
          .setVisible(getActiveSeason() === 'christmas'),
      )
    }

    // 3. Curled sleeping ginger tabby cat on windowsill (visible when studying together)
    this.catImg = add(
      scene.add.image(185, 129, STUDY_PROPS_ATLAS, 'cat-0').setOrigin(0).setDepth(5).setVisible(false),
    )

    // 4. Dual-person carved-oak study desk (swappable via applyFixtures)
    this.deskImg = add(scene.add.image(75, 158, STUDY_ART_KEYS.desk).setOrigin(0).setDepth(6))

    // 5. Center glazed ceramic vase (+ blooming crimson rose when together)
    this.vaseImg = add(
      scene.add.image(155, 142, STUDY_PROPS_ATLAS, 'vase-empty').setOrigin(0).setDepth(7),
    )

    // 6. Per-seat emerald banker's lamps, journals, signature mugs, steam & chairs
    const makeSeat = (idx: 0 | 1): SeatPropSprites => {
      const sx = seats[idx]
      const lx = lamps[idx]
      const mugX = idx === 0 ? sx - 18 : sx + 11
      const steamX = idx === 0 ? sx - 16 : sx + 13
      return {
        lamp: add(scene.add.image(lx - 7, 149, STUDY_PROPS_ATLAS, 'lamp-off').setOrigin(0).setDepth(7)),
        book: add(
          scene.add.image(sx - 8, 161, STUDY_PROPS_ATLAS, idx === 0 ? 'book-closed-bear' : 'book-closed-her')
            .setOrigin(0)
            .setDepth(7),
        ),
        mug: add(
          scene.add.image(mugX, 160, STUDY_PROPS_ATLAS, idx === 0 ? 'mug-bear' : 'mug-her')
            .setOrigin(0)
            .setDepth(7),
        ),
        steam: add(
          scene.add.image(steamX, 152, STUDY_PROPS_ATLAS, 'steam-0')
            .setOrigin(0)
            .setDepth(8)
            .setVisible(false),
        ),
        chairEmpty: add(
          scene.add.image(sx - 10, 180, STUDY_PROPS_ATLAS, 'chair-empty')
            .setOrigin(0)
            .setDepth(8)
            .setVisible(false),
        ),
        chairFront: add(
          scene.add.image(sx - 10, 184, STUDY_PROPS_ATLAS, 'chair-front')
            .setOrigin(0)
            .setDepth(16)
            .setVisible(false),
        ),
      }
    }
    this.seatProps = [makeSeat(0), makeSeat(1)]
  }

  applyFixtures(fixtures: Record<string, string>): void {
    this.fixtures = { ...this.fixtures, ...fixtures }
    const rugKey =
      this.fixtures.rug === 'winter_hearth' && this.scene.textures.exists(FIXTURE_ART_KEYS.studyRugWinter)
        ? FIXTURE_ART_KEYS.studyRugWinter
        : STUDY_ART_KEYS.rug
    this.rugImg.setTexture(rugKey)

    const deskKey =
      this.fixtures.desk === 'winter_hearth' && this.scene.textures.exists(FIXTURE_ART_KEYS.studyDeskWinter)
        ? FIXTURE_ART_KEYS.studyDeskWinter
        : STUDY_ART_KEYS.desk
    this.deskImg.setTexture(deskKey)

    const winterChair =
      this.fixtures.chair === 'winter_hearth' &&
      this.scene.textures.exists(FIXTURE_ART_KEYS.studyChairEmptyWinter) &&
      this.scene.textures.exists(FIXTURE_ART_KEYS.studyChairFrontWinter)
    for (const sp of this.seatProps) {
      if (winterChair) {
        sp.chairEmpty.setTexture(FIXTURE_ART_KEYS.studyChairEmptyWinter)
        sp.chairFront.setTexture(FIXTURE_ART_KEYS.studyChairFrontWinter)
      } else {
        sp.chairEmpty.setTexture(STUDY_PROPS_ATLAS, 'chair-empty')
        sp.chairFront.setTexture(STUDY_PROPS_ATLAS, 'chair-front')
      }
    }
  }

  update(params: StudyDynamicParams): void {
    // Refresh 128x82 4x4 Bayer sea window only when quantized hour/beat/beacon/season changes
    const season = getActiveSeason()
    const winKey = `${season}:${Math.round(params.hour * 12)}:${params.beat}:${params.lighthouseHex}`
    if (winKey !== this.lastWindowKey) {
      this.lastWindowKey = winKey
      paintStudyWindow(this.scene, params.hour, params.beat, params.lighthouseHex)
    }
    this.windowSnow.setVisible(isWinterSeason(season))
    this.xmasGarland?.setVisible(season === 'christmas')

    // Sleeping ginger tabby cat (4 native 1:1 frames: breathing + gentle tail flick)
    if (params.together) {
      const catFrame = `cat-${params.beat % 4}`
      this.catImg.setFrame(catFrame).setVisible(true)
    } else {
      this.catImg.setVisible(false)
    }

    // Center ceramic vase (blooming rose when together)
    this.vaseImg.setFrame(params.together ? 'vase-rose' : 'vase-empty')

    // Per-seat desk props & chairs
    const night = studyNightFactor(params.hour)
    const { seats } = STUDY_LAYOUT
    params.seats.forEach((seat, idx) => {
      const sp = this.seatProps[idx]
      const sx = seats[idx]
      const focusing = seat.phase === 'focusing' || seat.phase === 'stopwatch'
      const resting = seat.phase === 'resting'
      const seated = seat.seated ?? seat.present

      const lampFrame = focusing ? 'lamp-focus' : seat.present && night > 0.25 ? 'lamp-soft' : 'lamp-off'
      sp.lamp.setFrame(lampFrame)

      const gearKey = idx === 0 ? 'desk_gear_bear' : 'desk_gear_her'
      const useLaptop =
        this.fixtures[gearKey] === 'laptop' &&
        this.scene.textures.exists(FIXTURE_ART_KEYS.studyLaptopClosed) &&
        this.scene.textures.exists(FIXTURE_ART_KEYS.studyLaptopOpen0)
      if (useLaptop) {
        if (focusing) {
          const openKey = (params.beat + idx) % 2 === 0 ? FIXTURE_ART_KEYS.studyLaptopOpen0 : FIXTURE_ART_KEYS.studyLaptopOpen1
          sp.book.setPosition(sx - 10, 158).setTexture(openKey)
        } else {
          sp.book.setPosition(sx - 9, 161).setTexture(FIXTURE_ART_KEYS.studyLaptopClosed)
        }
      } else if (focusing) {
        sp.book.setPosition(sx - 10, 161).setTexture(STUDY_PROPS_ATLAS, `book-open-${(params.beat + idx) % 2}`)
      } else {
        sp.book.setPosition(sx - 8, 161).setTexture(STUDY_PROPS_ATLAS, idx === 0 ? 'book-closed-bear' : 'book-closed-her')
      }

      if (resting) {
        sp.steam.setFrame(`steam-${params.beat % 3}`).setVisible(true)
      } else {
        sp.steam.setVisible(false)
      }

      sp.chairEmpty.setVisible(!seated)
      sp.chairFront.setVisible(seated)
    })
  }

  updateSeasonal(timeMs: number, deltaMs: number, reducedMotion: boolean): void {
    if (isWinterSeason()) {
      this.windowSnow.update(timeMs, deltaMs, reducedMotion)
    }
  }

  destroy(): void {
    this.windowSnow.destroy()
    for (const obj of this.allObjects) obj.destroy()
    this.allObjects.length = 0
  }
}
