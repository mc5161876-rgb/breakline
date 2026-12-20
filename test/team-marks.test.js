import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { TeamPractice } from '../team-practice.js'
import { teamMark, shareMark } from '../team-marks.js'
import { castWorld, direction } from '../public/arena.js'
import { maps } from '../public/maps.js'

function arena(map = 'solstice', n = 4) {
  const game = new Game(map, n)
  game.online.fill(true)
  game.reset('live')
  return game
}
test('an ally callout ends at the first intact surface, without tagging a player', () => {
  const g = arena()
  const actor = g.players[2]
  Object.assign(actor, { x: 6.19, z: 7.4, y: -3.12, yaw: 0, pitch: 0 })
  const { board, wall } = castWorld(actor, direction(actor), g.boards)
  assert(maps.solstice.boards[board].glass)
  Object.assign(g.players[3], { x: actor.x, z: 6.98, y: actor.y })
  const mark = teamMark(g, 2, g.epoch)
  assert.equal(mark.seat, 2)
  assert.equal(mark.x, 6.19)
  assert.equal(mark.y, -1.5)
  assert(Math.abs(mark.z - actor.z + wall) < 0.006)
  assert.deepEqual(Object.keys(mark).sort(), ['epoch', 'seat', 'tick', 'type', 'x', 'y', 'z'])
  g.boards[board] = 0
  g.players[3].x = 4
  assert.equal(teamMark(g, 2, g.epoch), undefined)
  g.roundTick += 90
  const other = teamMark(g, 2, g.epoch)
  assert(other.z < mark.z - 2)
  assert.equal(mark.z, 6.34)
  assert(!JSON.stringify(g.state()).includes('"mark"'))
})
test('no callouts during duels, picks, spectator views or expired rounds', () => {
  const g = arena()
  g.phase = 'countdown'
  assert(!teamMark(g, 0, g.epoch))
  g.phase = 'live'
  g.players[0].hp = 0
  assert(!teamMark(g, 0, g.epoch))
  assert(!teamMark(g, 2, g.epoch - 1))
  assert(!teamMark(g, 11, g.epoch))
  g.mode = 'infected'
  assert(!teamMark(g, 4, g.epoch))
  const solo = arena('spillway', 1)
  assert(!teamMark(solo, 0, solo.epoch))
  g.mode = 'elimination'
  Object.assign(g.players[2], { pitch: 1.4, x: 7, y: 3.52, z: 20 })
  assert.equal(teamMark(g, 2, g.epoch)?.miss, true)
})
test('friendly seats receive a fixed point once, never a rival or an unoccupied seat', () => {
  const game = arena()
  const seats = game.players.map((_, i) => ({ ws: { i } }))
  seats[4] = null
  const feed = []
  const send = (ws, packet) => feed.push([ws.i, packet])
  for (let i = 0; i < 40; i++) shareMark({ game, seats }, 2, game.epoch, send)
  assert.deepEqual(
    feed.map((e) => e[0]),
    [0, 2, 6],
  )
  assert(feed.every((e) => e[1].type === 'mark' && e[1].seat === 2 && !e[1].miss))
  assert(!shareMark({ game, seats }, 3, game.epoch, send))
  assert.deepEqual(
    feed.map((e) => e[0]),
    [0, 2, 6, 1, 3, 5, 7],
  )
})
test('one teammate answers a drill call without overriding combat or following it into another round', () => {
  const g = new TeamPractice('spillway', 4, 'normal', 3)
  g.connect(0)
  g.reset('live')
  // Keep the four stand-ins still and out of earshot for a controlled opening.
  g.reset('countdown')
  g.phase = 'live'
  g.agents = g.agents.filter((a) => !(a.p.seat % 2))
  for (const p of g.players) if (p.seat % 2) Object.assign(p, { x: 12, z: -13 })
  const goal = { x: -7, y: 0, z: 12.5 }
  const seat = g.rally({ ...goal, seat: 0 })
  assert(seat > 0 && !(seat % 2))
  const p = g.players[seat],
    distance = () => Math.hypot(p.x - goal.x, p.z - goal.z)
  const before = distance()
  let closest = Infinity
  for (let i = 0; i < 80; i++) {
    g.tick()
    closest = Math.min(closest, distance())
  }
  assert(closest < before - 1.1)
  assert(!p.shot)
  g.reset('countdown')
  assert.equal(g.backup, null)
})

import { projectMark, canMark } from '../public/team-signals.js'
import { surviving, squadView } from '../public/team-view.js'
import { PerspectiveCamera, Vector3 } from 'three'
import { verticalField } from '../public/focus.js'

test('the world-space diamond stays on the camera ray even when scoped, pitched or turning past north', () => {
  let checks = 0
  for (const [w, h] of [
    [1920, 1080],
    [844, 390],
    [320, 568],
    [568, 320],
    [320, 320],
  ])
    for (const zoom of [1, 1.5, 3])
      for (const yaw of [-3.15, -1.1, 0, 1.54, 3.15])
        for (const pitch of [-1.4, -0.23, 0, 0.7, 1.4]) {
          const camera = new PerspectiveCamera(verticalField(zoom), w / h, 0.01, 150)
          camera.position.set(1.2, 4.1, -3.2)
          camera.rotation.set(pitch, yaw, 0, 'YXZ')
          camera.updateMatrixWorld()
          const view = { x: 1.2, y: 4.1, z: -3.2, yaw, pitch, zoom }
          for (const [a, b] of [
            [0, 0],
            [0.09, -0.075],
            [-0.08, 0.08],
            [-1.2, -2],
            [1.23, 1.1],
          ]) {
            const mark = new Vector3(a, b, 0.99).unproject(camera)
            const out = projectMark(mark, view, w, h, true)
            if (Math.abs(a) < 1) {
              assert.equal(out.arrow, null)
              assert(Math.abs(out.x - (w * (1 + a)) / 2) <= 0.51)
              assert(Math.abs(out.y - (h * (1 - b)) / 2) <= 0.51)
            } else {
              assert(out.arrow != null)
              assert((out.x - w * 0.5) / a > 0 && (out.y - h * 0.5) / b < 0)
              assert(out.x > 25 && out.x < w - 25 && out.y > 40 && out.y < h - 34)
            }
            checks++
          }
        }
  assert.equal(checks, 1875)
  const v = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }
  const bearing = (x, y, z) => projectMark({ x, y, z }, v, 960, 540)
  assert.equal(bearing(0, 2.1, -24).height, '↑')
  assert.equal(bearing(-1, -3, -18).height, '↓')
  assert.equal(bearing(0, 1.9, -24).height, '')
  assert(bearing(-4, 0, 14).x < 140)
  assert(bearing(4, 0, 14).x > 820)
  assert.equal(bearing(0, 0, -10).distance, 10)
})

test('team calls respect combat and become available again after shooting', () => {
  const g = new TeamPractice('mercato', 2, 'normal', 3)
  g.connect(0)
  g.reset('countdown')
  g.phase = 'live'
  const bot = g.players[2]
  const mark = { seat: 0, x: bot.x, z: bot.z, y: bot.y }
  bot.shot = 155
  bot.shotAge = 40
  assert.equal(g.rally(mark), undefined)
  bot.shotAge = 60
  assert.equal(g.rally(mark), 2)
  bot.climbing = 1
  assert.equal(g.rally(mark), undefined)
  bot.climbing = null
  bot.reload = 28
  assert.equal(g.rally(mark), undefined)
  g.players[0].emote = 'griddy'
  assert.equal(teamMark(g, 0, g.epoch), undefined)
  delete g.players[0].emote
  g.players[0].emoteRecovery = 1
  assert.equal(teamMark(g, 0, g.epoch), undefined)
  delete g.players[0].emoteRecovery
  assert(teamMark(g, 0, g.epoch))
})

test('hunts and independent lives never borrow elimination camera, gear or calls', () => {
  const g = arena()
  const state = { ...g.state(), online: g.online }
  assert(canMark(state, 0))
  const watch = squadView()
  for (const other of [
    { practice: {} },
    { challenge: {} },
    { hunt: {} },
    { mode: 'flag' },
    { mode: 'infected' },
    { teamSize: 1 },
    { phase: 'match' },
  ]) {
    const s = { ...state, ...other }
    assert(!canMark(s, 0))
    s.players = s.players.map((p, i) => (i ? p : { ...p, hp: 0 }))
    assert.deepEqual(surviving(s, 0), [])
  }
  state.players[0] = { ...state.players[0], hp: 0 }
  watch.observe(state, 0, 0, true, 0, 0)
  watch.observe(state, 0, 1300, false, 0, 0)
  assert.equal(watch.watching, 2)
  assert(watch.cycle(state, 0, -1))
  assert.equal(watch.watching, 6)
  watch.release()
  assert.equal(watch.watching, null)
  assert.equal(watch.cycle(state, 0, 1), false)
  assert(!canMark(state, 0))
})
