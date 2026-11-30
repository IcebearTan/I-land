import type Phaser from 'phaser'
import { PixelArt } from './island'
import { SP, STUDY_H, STUDY_LAYOUT, STUDY_ROOM_KEY, STUDY_W } from './studyLayout'

function drawWallsAndFloor(p: PixelArt): void {
  const { floorY, wainscotY } = STUDY_LAYOUT

  // Warm parchment-plaster upper attic wall (consistent with 1F home-atlas)
  p.rect(0, 0, STUDY_W, wainscotY, SP.wallBase)
  for (let y = 44; y < wainscotY; y += 16) {
    p.rect(14, y, 28, 1, SP.wallHi)
    p.rect(264, y + 6, 36, 1, SP.wallHi)
    p.rect(80, y + 10, 18, 1, SP.wallShade)
  }
  p.rect(0, 40, STUDY_W, 4, SP.wallShade)
  p.rect(0, 40, STUDY_W, 2, SP.wallDeep)

  // Carved-oak lower wainscoting panels + molded dado rail + baseboard
  p.rect(0, wainscotY, STUDY_W, floorY - wainscotY, SP.woodMid)
  p.rect(0, wainscotY - 2, STUDY_W, 2, SP.woodOut)
  p.rect(0, wainscotY, STUDY_W, 2, SP.woodHi)
  p.rect(0, wainscotY + 2, STUDY_W, 1, SP.woodDark)
  for (let x = 10; x < STUDY_W - 14; x += 18) {
    p.rect(x, wainscotY + 5, 14, 24, SP.woodDark)
    p.rect(x + 1, wainscotY + 6, 12, 22, SP.woodLit)
    p.rect(x + 2, wainscotY + 7, 10, 20, SP.woodMid)
    p.rect(x + 2, wainscotY + 7, 10, 1, SP.woodHi)
  }
  p.rect(0, floorY - 5, STUDY_W, 5, SP.woodDark)
  p.rect(0, floorY - 5, STUDY_W, 1, SP.woodHi)
  p.rect(0, floorY - 1, STUDY_W, 1, SP.woodOut)

  // Staggered oak plank floorboards (same craft as 1F home-atlas)
  p.rect(0, floorY, STUDY_W, STUDY_H - floorY, SP.floorMid)
  const plankH = 10
  const tones = [SP.floorMid, SP.floorLit, SP.floorMid, SP.floorDark]
  for (let row = 0; floorY + row * plankH < STUDY_H; row++) {
    const py = floorY + row * plankH
    const stagger = (row % 3) * 26 + (row % 2) * 14
    for (let px = -stagger; px < STUDY_W; px += 64) {
      const idx = Math.abs(Math.floor(px / 64) + row * 3) % tones.length
      p.rect(px, py, 64, plankH, tones[idx])
      p.rect(px, py + 1, 63, 1, SP.floorHi)
      p.rect(px, py + plankH - 1, 64, 1, SP.floorLine)
      p.rect(px, py, 1, plankH, SP.floorLine)
      p.rect(px + 2, py + 3, 1, 1, SP.woodDeep)
      p.rect(px + 2, py + 6, 1, 1, SP.woodDeep)
      p.rect(px + 14 + (row % 2) * 8, py + 4, 12, 1, SP.floorDark)
      p.rect(px + 38, py + 6, 10, 1, SP.floorHi)
    }
  }
  p.rect(0, floorY, STUDY_W, 2, SP.woodDeep)
  p.rect(0, floorY + 2, STUDY_W, 2, SP.floorDark)
}

function drawPitchedTimberRoof(p: PixelArt): void {
  // Seamless upper timber loft ceiling (y=0..34) for tall desktop viewports
  p.rect(0, 0, STUDY_W, 34, SP.beamOut)
  for (let y = 4; y < 32; y += 6) {
    p.rect(0, y, STUDY_W, 4, SP.beamDark)
    p.rect(0, y, STUDY_W, 1, SP.beamMid)
  }

  // Left & right sloped attic eaves panels
  p.polygon([[0, 32], [86, 32], [0, 92]], SP.beamOut)
  p.polygon([[0, 32], [74, 32], [0, 82]], SP.beamDark)
  p.polygon([[STUDY_W, 32], [STUDY_W - 86, 32], [STUDY_W, 92]], SP.beamOut)
  p.polygon([[STUDY_W, 32], [STUDY_W - 74, 32], [STUDY_W, 82]], SP.beamDark)
  for (let i = 0; i < 6; i++) {
    const oy = 38 + i * 8
    const ox = Math.max(4, 68 - i * 11)
    p.rect(0, oy, ox, 1, SP.beamMid)
    p.rect(STUDY_W - ox, oy, ox, 1, SP.beamMid)
  }

  // Heavy carved diagonal oak rafters flanking both slopes
  p.polygon([[0, 84], [74, 32], [88, 32], [0, 94]], SP.woodOut)
  p.polygon([[0, 86], [76, 33], [84, 33], [0, 91]], SP.beamMid)
  p.polygon([[0, 86], [76, 33], [79, 33], [0, 88]], SP.beamHi)

  p.polygon([[STUDY_W, 84], [STUDY_W - 74, 32], [STUDY_W - 88, 32], [STUDY_W, 94]], SP.woodOut)
  p.polygon([[STUDY_W, 86], [STUDY_W - 76, 33], [STUDY_W - 84, 33], [STUDY_W, 91]], SP.beamMid)
  p.polygon([[STUDY_W, 86], [STUDY_W - 76, 33], [STUDY_W - 79, 33], [STUDY_W, 88]], SP.beamHi)

  // Horizontal collar tie beam + brass rivets
  p.rect(0, 31, STUDY_W, 10, SP.woodOut)
  p.rect(0, 32, STUDY_W, 7, SP.beamDark)
  p.rect(0, 33, STUDY_W, 3, SP.beamMid)
  p.rect(0, 33, STUDY_W, 1, SP.beamHi)
  for (const bx of [82, 234]) {
    p.rect(bx, 33, 4, 6, SP.woodOut)
    p.rect(bx + 1, 34, 2, 1, SP.brassHi)
    p.rect(bx + 1, 37, 2, 1, SP.brassMid)
  }

  // Left & right carved oak corner posts framing the diorama
  for (const px of [0, STUDY_W - 6]) {
    p.rect(px, 0, 6, STUDY_H, SP.woodOut)
    p.rect(px + 1, 0, 4, STUDY_H, SP.beamDark)
    p.rect(px + 2, 0, 1, STUDY_H, SP.beamMid)
  }

  // Overhead fairy light cord & bulbs along the collar beam (aligned to STUDY_LAYOUT.fairyBulbs)
  for (let x = 86; x <= 234; x++) {
    const seg = ((x - 86) % 34) / 34
    const sag = Math.round(Math.sin(seg * Math.PI) * 3)
    p.rect(x, 39 + sag, 1, 1, SP.woodOut)
  }
  for (const [bx, by] of STUDY_LAYOUT.fairyBulbs) {
    p.rect(bx - 1, by - 1, 3, 1, SP.woodDark)
    p.rect(bx - 1, by, 3, 3, SP.warm)
    p.rect(bx, by + 1, 1, 1, SP.warmHot)
  }
}

function drawFixtureContactShadows(p: PixelArt): void {
  const { window: win, shelf, clock, sconce } = STUDY_LAYOUT
  // Subtle opaque architectural grounding shadows behind PNG furniture
  p.rect(win.x - 6, win.y - 5, win.w + 12, win.h + 11, SP.wallDeep)
  p.rect(shelf.x + shelf.w, shelf.y + 4, 3, shelf.h - 4, SP.wallDeep)
  p.rect(shelf.x + 2, shelf.y + shelf.h, shelf.w, 3, SP.floorLine)
  p.ellipse(clock.cx + 1, clock.cy + 1, 11, 11, SP.wallShade)
  p.rect(sconce.cx - 3, sconce.cy - 2, 8, 12, SP.wallDeep)
}

/** Builds the crisp 320x304 static attic architectural shell (furniture is mounted as 16-bit PNGs). */
export function buildStudyRoomTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(STUDY_ROOM_KEY)) return
  const p = new PixelArt(STUDY_W, STUDY_H)
  drawWallsAndFloor(p)
  drawPitchedTimberRoof(p)
  drawFixtureContactShadows(p)
  p.texture(scene, STUDY_ROOM_KEY)
}
