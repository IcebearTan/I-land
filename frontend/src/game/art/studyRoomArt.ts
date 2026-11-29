import type Phaser from 'phaser'
import { PixelArt } from './island'
import { SP, STUDY_H, STUDY_LAYOUT, STUDY_ROOM_KEY, STUDY_W } from './studyLayout'

function drawWallsAndFloor(p: PixelArt): void {
  const { floorY, wainscotY } = STUDY_LAYOUT

  // Warm parchment-plaster upper attic wall (consistent with 1F home-atlas)
  p.rect(0, 0, STUDY_W, wainscotY, SP.wallBase)
  // Subtle hand-plastered horizontal tone bands & shadow under rafters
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
      // Vertical plank joint & twin nail pins
      p.rect(px, py, 1, plankH, SP.floorLine)
      p.rect(px + 2, py + 3, 1, 1, SP.woodDeep)
      p.rect(px + 2, py + 6, 1, 1, SP.woodDeep)
      // Subtle wood grain streaks
      p.rect(px + 14 + (row % 2) * 8, py + 4, 12, 1, SP.floorDark)
      p.rect(px + 38, py + 6, 10, 1, SP.floorHi)
    }
  }
  // Soft wall-to-floor ambient occlusion shadow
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

  // Left & right sloped attic eaves panels (angled timber tongue-and-groove)
  p.polygon([[0, 32], [86, 32], [0, 92]], SP.beamOut)
  p.polygon([[0, 32], [74, 32], [0, 82]], SP.beamDark)
  p.polygon([[STUDY_W, 32], [STUDY_W - 86, 32], [STUDY_W, 92]], SP.beamOut)
  p.polygon([[STUDY_W, 32], [STUDY_W - 74, 32], [STUDY_W, 82]], SP.beamDark)
  // Subtle sloped plank lines in the eaves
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

  // Horizontal collar tie beam + iron-brass brackets + side wall timber framing
  p.rect(0, 31, STUDY_W, 10, SP.woodOut)
  p.rect(0, 32, STUDY_W, 7, SP.beamDark)
  p.rect(0, 33, STUDY_W, 3, SP.beamMid)
  p.rect(0, 33, STUDY_W, 1, SP.beamHi)
  // Brass rivets on beam joints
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

  // Delicate overhead fairy light cord & bulbs along the collar beam (matching 1F home style)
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

function drawWovenRug(p: PixelArt): void {
  const { x, y, w, h } = STUDY_LAYOUT.rug
  // Subtle contact shadow beneath the rug
  p.rect(x + 1, y + h, w - 2, 2, SP.floorLine)
  // Left & right woven cream fringes
  for (let fy = y + 2; fy < y + h - 2; fy += 3) {
    p.rect(x - 3, fy, 3, 2, SP.rugCream)
    p.rect(x - 3, fy + 1, 2, 1, SP.rugCreamShade)
    p.rect(x + w, fy, 3, 2, SP.rugCream)
    p.rect(x + w + 1, fy + 1, 2, 1, SP.rugCreamShade)
  }
  // Outer terracotta border & inner teal + cream tapestry frame
  p.rect(x, y, w, h, SP.rugOut)
  p.rect(x + 1, y + 1, w - 2, h - 2, SP.rugRed)
  p.rect(x + 2, y + 2, w - 4, 2, SP.rugRedHi)
  p.rect(x + 5, y + 5, w - 10, h - 10, SP.rugCream)
  p.rect(x + 7, y + 7, w - 14, h - 14, SP.rugTeal)
  p.rect(x + 8, y + 8, w - 16, 1, SP.rugTealHi)
  p.rect(x + 11, y + 11, w - 22, h - 22, SP.rugCream)
  p.rect(x + 11, y + h - 13, w - 22, 2, SP.rugCreamShade)

  // Corner woven diamond motifs
  const corners = [
    [x + 15, y + 14], [x + w - 19, y + 14],
    [x + 15, y + h - 18], [x + w - 19, y + h - 18],
  ]
  for (const [cx, cy] of corners) {
    p.rect(cx + 1, cy, 2, 4, SP.rugRed)
    p.rect(cx, cy + 1, 4, 2, SP.rugRed)
    p.rect(cx + 1, cy + 1, 2, 2, SP.warm)
  }
}

function drawOakBookshelf(p: PixelArt): void {
  const { x, y, w, h } = STUDY_LAYOUT.shelf
  // Floor & right wall drop shadow
  p.rect(x + 2, y + h, w, 3, SP.floorLine)
  p.rect(x + w, y + 4, 3, h - 4, SP.wallDeep)

  // Molded cornice crown & heavy carved-oak cabinet body
  p.rect(x - 2, y - 3, w + 4, 5, SP.woodOut)
  p.rect(x - 1, y - 2, w + 2, 3, SP.woodLit)
  p.rect(x - 1, y - 2, w + 2, 1, SP.woodHi)
  p.rect(x, y + 2, w, h - 2, SP.woodOut)
  p.rect(x + 1, y + 2, w - 2, h - 4, SP.woodMid)
  p.rect(x + 1, y + 2, 2, h - 4, SP.woodHi)
  p.rect(x + 4, y + 4, w - 8, h - 10, SP.woodDeep)

  // Bottom plinth with subtle oak feet
  p.rect(x, y + h - 6, w, 6, SP.woodOut)
  p.rect(x + 1, y + h - 5, w - 2, 4, SP.woodDark)
  p.rect(x + 1, y + h - 5, w - 2, 1, SP.woodLit)

  // 4 varied shelves filled with richly shaded hardcover books
  const spines = [
    ['#b84d4b', '#d9766e'], ['#44786e', '#6da195'], ['#c9923d', '#e8bb68'],
    ['#546b99', '#7d95c2'], ['#9c5f7b', '#c485a1'], ['#688f52', '#92b879'],
    ['#8d5b3e', '#b5805d'], ['#c47249', '#e39970'],
  ]
  const rowYs = [y + 22, y + 43, y + 64, y + 85]
  rowYs.forEach((ry, row) => {
    // Shelf board + underside shadow
    p.rect(x + 4, ry, w - 8, 3, SP.woodDark)
    p.rect(x + 4, ry, w - 8, 1, SP.woodHi)
    p.rect(x + 4, ry + 3, w - 8, 2, SP.woodOut)

    let bx = x + 6
    let idx = row * 5
    while (bx < x + w - 10) {
      // Leave one charming horizontal book stack on row 1 right side
      if (row === 1 && bx > x + w - 22) {
        p.rect(bx + 1, ry - 4, 12, 4, '#44786e')
        p.rect(bx + 2, ry - 3, 10, 1, '#6da195')
        p.rect(bx + 2, ry - 8, 10, 4, '#c9923d')
        p.rect(bx + 3, ry - 7, 8, 1, '#e8bb68')
        break
      }
      const bw = 4 + ((idx + row) % 2)
      const bh = 11 + ((idx * 3 + row * 2) % 6)
      const [base, hi] = spines[idx % spines.length]
      p.rect(bx, ry - bh, bw, bh, SP.woodOut)
      p.rect(bx + 1, ry - bh + 1, bw - 2, bh - 1, base)
      p.rect(bx + 1, ry - bh + 1, 1, bh - 1, hi)
      // Gold spine band accent
      if (bh >= 13) p.rect(bx + 1, ry - bh + 3, bw - 2, 1, SP.warm)
      bx += bw + (idx % 4 === 2 ? 1 : 0)
      idx++
    }
  })

  // Vintage brass desktop globe atop the bookshelf (clear of left sloped rafter)
  const gx = x + 21
  const gy = y - 12
  p.rect(gx - 3, y - 5, 11, 2, SP.woodOut)
  p.rect(gx - 2, y - 5, 9, 1, SP.woodLit)
  p.rect(gx + 1, y - 8, 3, 3, SP.brassDark)
  p.rect(gx + 2, y - 8, 1, 2, SP.brassHi)
  // Brass meridian arc
  p.rect(gx - 3, gy - 3, 2, 9, SP.brassMid)
  p.rect(gx - 2, gy - 4, 7, 1, SP.brassHi)
  p.rect(gx - 2, gy + 5, 7, 1, SP.brassDark)
  // Ocean sphere + painted emerald continents + crisp specular highlight
  p.ellipse(gx + 2, gy, 5, 5, SP.woodOut)
  p.ellipse(gx + 2, gy, 4, 4, '#4e8bb0')
  p.ellipse(gx + 1, gy - 1, 3, 3, '#6aa9c9')
  p.rect(gx + 1, gy - 2, 3, 2, SP.leafMid)
  p.rect(gx + 2, gy, 3, 2, SP.leafLit)
  p.rect(gx, gy + 1, 2, 2, SP.leafMid)
  p.rect(gx, gy - 2, 1, 1, SP.cream)

  // Small stacked leather notebooks beside the globe
  p.rect(x + 37, y - 6, 16, 3, SP.woodOut)
  p.rect(x + 38, y - 5, 14, 2, '#9c5f7b')
  p.rect(x + 39, y - 9, 13, 3, SP.woodOut)
  p.rect(x + 40, y - 8, 11, 2, '#546b99')
}

function drawClockAndSconce(p: PixelArt): void {
  const { cx, cy } = STUDY_LAYOUT.clock
  // Carved oak wall clock (vintage rounded-pixel frame)
  p.ellipse(cx + 1, cy + 2, 11, 11, SP.wallDeep)
  p.ellipse(cx, cy, 11, 11, SP.woodOut)
  p.ellipse(cx, cy, 10, 10, SP.woodMid)
  p.ellipse(cx, cy - 1, 9, 9, SP.woodLit)
  p.ellipse(cx, cy, 8, 8, SP.woodDark)
  p.ellipse(cx, cy, 7, 7, SP.cream)
  p.rect(cx - 5, cy - 6, 10, 1, '#e8dcc2')
  // 12 / 3 / 6 / 9 tick marks
  p.rect(cx, cy - 6, 1, 2, SP.woodDark)
  p.rect(cx, cy + 5, 1, 2, SP.woodDark)
  p.rect(cx - 6, cy, 2, 1, SP.woodDark)
  p.rect(cx + 5, cy, 2, 1, SP.woodDark)
  // Hour & minute hands + brass center pin
  p.rect(cx, cy - 4, 1, 4, SP.ink)
  p.rect(cx, cy, 4, 1, SP.rugRed)
  p.rect(cx, cy, 1, 1, SP.brassHi)
  // Tiny brass pendulum finial beneath clock
  p.rect(cx - 2, cy + 11, 5, 3, SP.woodOut)
  p.rect(cx - 1, cy + 11, 3, 2, SP.brassMid)
  p.rect(cx, cy + 11, 1, 1, SP.brassHi)

  // Vintage brass warm wall sconce (aligned with 1F sconce craft)
  const { cx: sx, cy: sy } = STUDY_LAYOUT.sconce
  p.rect(sx - 2, sy + 4, 6, 8, SP.wallDeep)
  p.rect(sx - 3, sy + 2, 6, 8, SP.woodOut)
  p.rect(sx - 2, sy + 3, 4, 6, SP.brassDark)
  p.rect(sx - 1, sy + 4, 2, 4, SP.brassHi)
  // Curved brass arm & frosted warm glass lantern shade
  p.rect(sx - 5, sy - 6, 10, 9, SP.woodOut)
  p.rect(sx - 4, sy - 5, 8, 7, SP.warm)
  p.rect(sx - 3, sy - 4, 6, 5, SP.warmHot)
  p.rect(sx - 4, sy - 5, 8, 1, SP.brassMid)
  p.rect(sx - 6, sy - 7, 12, 2, SP.woodOut)
  p.rect(sx - 5, sy - 7, 10, 1, SP.brassHi)
}

function drawOakStudyDesk(p: PixelArt): void {
  const { x, y, w, topH, legBottom } = STUDY_LAYOUT.desk
  // Soft floor AO shadow under the whole desk
  p.rect(x + 4, legBottom - 2, w - 8, 5, SP.rugOut)
  p.rect(x + 2, y + topH, w - 4, 3, SP.woodOut)

  // Left & right drawer pedestals with brass pulls
  for (const dx of [x + 4, x + w - 26]) {
    p.rect(dx, y + topH - 1, 22, legBottom - (y + topH) + 1, SP.woodOut)
    p.rect(dx + 1, y + topH, 20, legBottom - (y + topH) - 1, SP.woodDark)
    // Two carved drawers per side
    for (const dy of [y + topH + 2, y + topH + 11]) {
      p.rect(dx + 2, dy, 18, 7, SP.woodMid)
      p.rect(dx + 2, dy, 18, 1, SP.woodHi)
      p.rect(dx + 2, dy + 6, 18, 1, SP.woodDeep)
      p.rect(dx + 9, dy + 3, 4, 2, SP.brassDark)
      p.rect(dx + 10, dy + 3, 2, 1, SP.brassHi)
    }
  }
  // Back modesty cross-rail visible between drawer pedestals
  p.rect(x + 26, y + topH, w - 52, 8, SP.woodOut)
  p.rect(x + 26, y + topH + 1, w - 52, 5, SP.woodDeep)

  // Thick carved-oak tabletop with beveled top highlight, woodgrain & front lip
  p.rect(x, y - 2, w, topH + 2, SP.woodOut)
  p.rect(x + 1, y - 1, w - 2, topH - 3, SP.woodLit)
  p.rect(x + 1, y - 1, w - 2, 2, SP.woodHi)
  // Delicate plank grain streaks on tabletop
  p.rect(x + 14, y + 4, 36, 1, SP.woodMid)
  p.rect(x + 74, y + 7, 44, 1, SP.woodMid)
  p.rect(x + 128, y + 3, 26, 1, SP.woodHi)
  // Front edge bevel molding
  p.rect(x + 1, y + topH - 4, w - 2, 3, SP.woodDark)
  p.rect(x + 1, y + topH - 4, w - 2, 1, SP.woodMid)
}

function drawAtticStairHatch(p: PixelArt): void {
  // 右下地板下楼木梯活板门（与一楼阁楼木梯呼应，提示此处可下楼回客厅）
  const x = 266
  const y = 230
  const w = 32
  const h = 16
  p.rect(x + 1, y + h, w, 2, SP.floorLine)
  p.rect(x, y, w, h, SP.woodOut)
  p.rect(x + 1, y + 1, w - 2, h - 2, SP.woodDark)
  p.rect(x + 2, y + 2, w - 4, h - 4, SP.woodMid)
  p.rect(x + 2, y + 2, w - 4, 1, SP.woodHi)
  // 木梯横踏步暗纹
  for (const ry of [y + 5, y + 8, y + 11]) {
    p.rect(x + 4, ry, w - 8, 1, SP.woodOut)
    p.rect(x + 4, ry + 1, w - 8, 1, SP.woodLit)
  }
  // 左侧两枚黄铜铰链 + 右侧圆形黄铜拉环
  for (const hy of [y + 3, y + 11]) {
    p.rect(x + 1, hy, 3, 2, SP.brassDark)
    p.rect(x + 1, hy, 2, 1, SP.brassHi)
  }
  p.rect(x + w - 7, y + 6, 4, 4, SP.woodOut)
  p.rect(x + w - 6, y + 7, 2, 2, SP.brassHi)
}

/** Builds the crisp 320x304 static attic room pixel texture once per scene boot. */
export function buildStudyRoomTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(STUDY_ROOM_KEY)) return
  const p = new PixelArt(STUDY_W, STUDY_H)
  drawWallsAndFloor(p)
  drawPitchedTimberRoof(p)
  drawWovenRug(p)
  drawAtticStairHatch(p)
  drawOakBookshelf(p)
  drawClockAndSconce(p)
  drawOakStudyDesk(p)
  p.texture(scene, STUDY_ROOM_KEY)
}
