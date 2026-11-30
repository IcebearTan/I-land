import type Phaser from 'phaser'
import { STUDY_LAYOUT } from './studyLayout'
import { buildStudyRoomTexture } from './studyRoomArt'
import { STUDY_WINDOW_KEY } from './studyWindow'

export {
  STUDY_CORE,
  STUDY_H,
  STUDY_LAYOUT,
  STUDY_MOBILE_FOCUS,
  STUDY_ROOM_KEY,
  STUDY_W,
  studyDesktopConsoleWidth,
  studyNightFactor,
  type StudyDynamicParams,
  type StudySeatVisual,
} from './studyLayout'
export { StudyPropsLayer } from './studyPropsArt'
export { StudyLighting, type StudyLightState } from './studyLighting'
export { STUDY_WINDOW_KEY } from './studyWindow'

/** Ensures the static attic architectural texture & live Bayer window canvas exist before scene placement. */
export function createStudyArt(scene: Phaser.Scene): void {
  buildStudyRoomTexture(scene)
  if (!scene.textures.exists(STUDY_WINDOW_KEY)) {
    scene.textures.createCanvas(STUDY_WINDOW_KEY, STUDY_LAYOUT.window.w, STUDY_LAYOUT.window.h)
  }
}
