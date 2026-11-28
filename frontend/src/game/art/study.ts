import type Phaser from 'phaser'
import {
  STUDY_CHAIRS_KEY,
  STUDY_DYNAMIC_KEY,
  STUDY_H,
  STUDY_W,
} from './studyLayout'
import { buildStudyRoomTexture } from './studyRoomArt'

export {
  STUDY_CHAIRS_KEY,
  STUDY_CORE,
  STUDY_DYNAMIC_KEY,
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
export { paintStudyDynamic } from './studyPropsArt'
export { StudyLighting, type StudyLightState } from './studyLighting'

/** Ensures all static and dynamic attic diorama textures exist before scene placement. */
export function createStudyArt(scene: Phaser.Scene): void {
  buildStudyRoomTexture(scene)
  if (!scene.textures.exists(STUDY_DYNAMIC_KEY)) {
    scene.textures.createCanvas(STUDY_DYNAMIC_KEY, STUDY_W, STUDY_H)
  }
  if (!scene.textures.exists(STUDY_CHAIRS_KEY)) {
    scene.textures.createCanvas(STUDY_CHAIRS_KEY, STUDY_W, STUDY_H)
  }
}
