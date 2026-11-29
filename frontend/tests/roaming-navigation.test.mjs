import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const compileSource = (code) =>
  ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
const compile = (path) => compileSource(fs.readFileSync(new URL(path, import.meta.url), 'utf8'))
const moduleUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')

const navUrl = moduleUrl(compile('../src/interior/navigation.ts'))
const { homeWalkable, homeRoute } = await import(navUrl)

const artSource = fs.readFileSync(new URL('../src/game/art/seaside.ts', import.meta.url), 'utf8')
const layoutSource = artSource.slice(
  artSource.indexOf('export function seasideLayout'),
  artSource.indexOf('export function createSeasideArt'),
)
const seasideLayoutUrl = moduleUrl(compileSource(layoutSource))
const { seasideLayout, seasideActorPosition } = await import(seasideLayoutUrl)

const seasideNavUrl = moduleUrl(
  compile('../src/game/art/seasideNavigation.ts')
    .replace(/from ['"]\.\.\/\.\.\/interior\/navigation['"]/, `from '${navUrl}'`)
    .replace(/from ['"]\.\/seaside['"]/, `from '${seasideLayoutUrl}'`),
)
const seasideNav = await import(seasideNavUrl)

const baseArtUrl = moduleUrl(compile('../src/game/art.ts'))
const studyLayoutUrl = moduleUrl(
  compile('../src/game/art/studyLayout.ts').replace(/from ['"]\.\.\/art['"]/, `from '${baseArtUrl}'`),
)
const studyNavUrl = moduleUrl(
  compile('../src/game/art/studyNavigation.ts')
    .replace(/from ['"]\.\.\/\.\.\/interior\/navigation['"]/, `from '${navUrl}'`)
    .replace(/from ['"]\.\/studyLayout['"]/, `from '${studyLayoutUrl}'`),
)
const { STUDY_LAYOUT } = await import(studyLayoutUrl)
const studyNav = await import(studyNavUrl)

const groveNavUrl = moduleUrl(
  compile('../src/game/art/groveNavigation.ts').replace(
    /from ['"]\.\.\/\.\.\/interior\/navigation['"]/,
    `from '${navUrl}'`,
  ),
)
const groveNav = await import(groveNavUrl)

test('seaside geometry blocks deck interior while keeping standing point and beach paths routable on desktop & mobile', () => {
  for (const [w, h] of [[560, 370], [195, 422]]) {
    const geom = seasideNav.seasideGeometry(w, h)
    const layout = seasideLayout(w, h)
    const stand0 = seasideActorPosition(w, h, 0, 'standing')
    assert.equal(homeWalkable(geom, stand0.x, stand0.y), true)
    assert.equal(homeWalkable(geom, layout.center, layout.seatY), false)

    const exit = seasideNav.seasideExitAnchor(w, h)
    assert.equal(homeWalkable(geom, exit.x, exit.y), true)
    const route = homeRoute(geom, stand0, exit)
    assert.ok(route && route.length > 0, `expected valid route to exit for ${w}x${h}`)
  }
})

test('seaside nearby interaction prefers seat when standing at deck and detects lantern, picnic, shell and exit', () => {
  const w = 560, h = 370
  const layout = seasideLayout(w, h)
  const stand0 = seasideActorPosition(w, h, 0, 'standing')
  const nearDeck = seasideNav.findNearbySeasideInteraction(w, h, stand0, 0)
  assert.equal(nearDeck?.kind, 'seat')

  const lanternHit = seasideNav.hitSeasideObject(w, h, { x: layout.center - 47, y: layout.seatY - 4 }, stand0, 0, 'standing', false)
  assert.equal(lanternHit?.kind, 'lantern')
  assert.equal(homeWalkable(seasideNav.seasideGeometry(w, h), lanternHit.point.x, lanternHit.point.y), true)

  const picnicHit = seasideNav.hitSeasideObject(w, h, { x: layout.center + 46, y: layout.seatY }, stand0, 0, 'standing', false)
  assert.equal(picnicHit?.kind, 'picnic')
  assert.equal(homeWalkable(seasideNav.seasideGeometry(w, h), picnicHit.point.x, picnicHit.point.y), true)

  const starHit = seasideNav.hitSeasideObject(w, h, { x: layout.center - 74, y: layout.seatY + 18 }, stand0, 0, 'standing', false)
  assert.equal(starHit?.kind, 'shell')
  assert.equal(homeWalkable(seasideNav.seasideGeometry(w, h), starHit.point.x, starHit.point.y), true)

  const exit = seasideNav.seasideExitAnchor(w, h)
  assert.equal(seasideNav.findNearbySeasideInteraction(w, h, exit, 0)?.kind, 'exit')
})

test('study geometry allows routing around oak desk between bookshelf, seat, clock and stairs hatch', () => {
  const geom = studyNav.STUDY_GEOMETRY
  assert.equal(homeWalkable(geom, STUDY_LAYOUT.cx, 178), false, 'desk interior must be blocked')
  assert.equal(homeWalkable(geom, studyNav.STUDY_BOOKSHELF_STAND.x, studyNav.STUDY_BOOKSHELF_STAND.y), true)
  assert.equal(homeWalkable(geom, studyNav.STUDY_CLOCK_STAND.x, studyNav.STUDY_CLOCK_STAND.y), true)
  assert.equal(homeWalkable(geom, studyNav.STUDY_STAIRS_STAND.x, studyNav.STUDY_STAIRS_STAND.y), true)

  const bearStand = studyNav.studySeatStand('bear')
  const herStand = studyNav.studySeatStand('her')
  assert.equal(homeWalkable(geom, bearStand.x, bearStand.y), true)
  assert.equal(homeWalkable(geom, herStand.x, herStand.y), true)

  const r1 = homeRoute(geom, studyNav.STUDY_BOOKSHELF_STAND, studyNav.STUDY_CLOCK_STAND)
  assert.ok(r1 && r1.length > 0, 'should route from bookshelf around desk to clock')
  const r2 = homeRoute(geom, bearStand, studyNav.STUDY_STAIRS_STAND)
  assert.ok(r2 && r2.length > 0, 'should route from seat stand to stairs hatch')
})

test('study click hit-testing and nearby interactions cover all attic props and solo vs together cat copy', () => {
  const from = studyNav.studySeatStand('bear')
  const shelfHit = studyNav.hitStudyObject({ x: 40, y: 120 }, from, 'bear', 'walking', false)
  assert.equal(shelfHit?.kind, 'bookshelf')
  assert.equal(homeWalkable(studyNav.STUDY_GEOMETRY, shelfHit.point.x, shelfHit.point.y), true)

  const clockHit = studyNav.hitStudyObject({ x: STUDY_LAYOUT.clock.cx, y: STUDY_LAYOUT.clock.cy }, from, 'bear', 'walking', false)
  assert.equal(clockHit?.kind, 'clock')

  const soloWin = studyNav.hitStudyObject({ x: STUDY_LAYOUT.cx, y: STUDY_LAYOUT.window.y + 30 }, from, 'bear', 'walking', false)
  assert.equal(soloWin?.kind, 'window')
  assert.equal(soloWin?.label, '远眺海景与灯塔')

  const togetherCat = studyNav.hitStudyObject({ x: STUDY_LAYOUT.cat.x + 6, y: STUDY_LAYOUT.cat.y + 2 }, from, 'bear', 'walking', true)
  assert.equal(togetherCat?.kind, 'window')
  assert.equal(togetherCat?.label, '摸摸窗台小橘猫')

  const stairsHit = studyNav.hitStudyObject({ x: 280, y: 236 }, from, 'bear', 'walking', false)
  assert.equal(stairsHit?.kind, 'stairs')

  assert.equal(studyNav.findNearbyStudyInteraction(from, 'bear', false)?.kind, 'seat')
  assert.equal(studyNav.findNearbyStudyInteraction(studyNav.STUDY_BOOKSHELF_STAND, 'bear', false)?.kind, 'bookshelf')
  assert.equal(studyNav.findNearbyStudyInteraction(studyNav.STUDY_CLOCK_STAND, 'bear', false)?.kind, 'clock')
  assert.equal(studyNav.findNearbyStudyInteraction(studyNav.STUDY_STAIRS_STAND, 'bear', false)?.kind, 'stairs')
})

test('grove geometry blocks ancient oak trunk while keeping standing spot and exit routable on desktop & mobile', () => {
  for (const [w, h] of [[560, 370], [195, 422]]) {
    const geom = groveNav.groveGeometry(w, h)
    const layout = groveNav.groveLayout(w, h)
    const stand0 = groveNav.groveActorPosition(w, h, 0, 'standing')
    const stand1 = groveNav.groveActorPosition(w, h, 1, 'standing')
    assert.equal(homeWalkable(geom, stand0.x, stand0.y), true)
    assert.equal(homeWalkable(geom, stand1.x, stand1.y), true)
    assert.equal(homeWalkable(geom, layout.center, layout.rootY), false, 'ancient oak trunk must be blocked')

    const exit = groveNav.groveExitAnchor(w, h)
    assert.equal(homeWalkable(geom, exit.x, exit.y), true)
    const route = homeRoute(geom, stand0, exit)
    assert.ok(route && route.length > 0, `expected valid grove route to exit for ${w}x${h}`)
  }
})

test('grove hit-testing and nearby interactions cover shade mat, trunk, stump tea, root lantern and exit', () => {
  const w = 560, h = 370
  const layout = groveNav.groveLayout(w, h)
  const stand0 = groveNav.groveActorPosition(w, h, 0, 'standing')
  assert.equal(groveNav.findNearbyGroveInteraction(w, h, stand0, 0)?.kind, 'seat')

  const matHit = groveNav.hitGroveObject(w, h, { x: layout.center, y: layout.seatY }, stand0, 0, 'standing', false)
  assert.equal(matHit?.kind, 'seat')
  assert.equal(homeWalkable(groveNav.groveGeometry(w, h), matHit.point.x, matHit.point.y), true)

  const trunkHit = groveNav.hitGroveObject(w, h, { x: layout.center, y: layout.rootY - 12 }, stand0, 0, 'standing', false)
  assert.equal(trunkHit?.kind, 'trunk')

  const teaHit = groveNav.hitGroveObject(w, h, { x: layout.stumpX, y: layout.stumpY - 4 }, stand0, 0, 'standing', false)
  assert.equal(teaHit?.kind, 'tea')
  assert.equal(homeWalkable(groveNav.groveGeometry(w, h), teaHit.point.x, teaHit.point.y), true)

  const lanternHit = groveNav.hitGroveObject(w, h, { x: layout.lanternX, y: layout.lanternY - 4 }, stand0, 0, 'standing', false)
  assert.equal(lanternHit?.kind, 'lantern')
  assert.equal(homeWalkable(groveNav.groveGeometry(w, h), lanternHit.point.x, lanternHit.point.y), true)

  const exit = groveNav.groveExitAnchor(w, h)
  assert.equal(groveNav.findNearbyGroveInteraction(w, h, exit, 0)?.kind, 'exit')
})
