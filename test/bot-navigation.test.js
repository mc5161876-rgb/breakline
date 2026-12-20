import assert from 'node:assert/strict'
import test from 'node:test'
import { graph, navigator } from '../bot-navigation.js'
import { challenger, clear, GodDuel } from '../god-bot.js'
import { eye, ground, spawn } from '../public/arena.js'
import { roomDefaults, stepPlayer } from '../public/duel.js'
import { rig } from '../public/oilrig.js'
import { crouchBit } from '../public/stance.js'
import { walkBit } from '../public/gait.js'
import { maps } from '../public/maps.js'

const coordinate = (p) => [p.x, p.y, p.z].map((v) => v.toFixed(2)).join('/')
const fixed = () => 0.5

// Integrate exactly the same acceleration, walk speed, stair sweep, ladder
// grabs, water drag and falling as Game. A graph edge alone proves little.
function travel(p, to, boards, drive = navigator(p.map)) {
  const start = coordinate(p)
  p.bloom = 0
  let ticks = 0,
    climbs = 0,
    previous = false
  while (ticks++ < 2700) {
    const command = drive.follow(p, to, boards)
    if (!command) break
    p.yaw = command.yaw
    p.pitch = command.pitch
    stepPlayer(p, command.k, roomDefaults, false, boards)
    if (!previous && p.climbing) climbs++
    previous = p.climbing
  }
  assert.ok(
    p.on && Math.abs(p.y - to.y) < 0.12 && Math.hypot(p.x - to.x, p.z - to.z) < 0.5,
    p.map + ' from ' + start + ' to ' + coordinate(to) + ' stopped at ' + coordinate(p),
  )
  return { ticks, climbs }
}

for (const map of Object.values(maps)) {
  test(map.name + ' lets either challenger reach the other spawn and every ladder landing', () => {
    const g = graph(map.id),
      health = map.boards?.map(() => 3)
    assert.equal(g.mounts.size, map.ladders?.length ?? 0)
    for (const seat of [0, 1]) {
      const start = () => spawn(seat, map.id)
      travel(start(), spawn(1 - seat, map.id), health)
      for (const { lower, upper } of g.mounts.values()) {
        assert.ok(g.reachable.has(lower), coordinate(lower))
        travel(start(), upper, health)
      }
    }
  })
}

test('dropping between the Hollow gallery and the low cabinet leaves a route past the shelves', () => {
  const hp = maps.hollow.boards.map(() => 3)
  for (const s of [-1, 1]) {
    const p = {
      ...spawn(0, 'hollow'),
      x: 7.16 * s,
      y: 1.75,
      z: -1.5 * s,
      yaw: (s * Math.PI) / 2,
      bloom: 0,
    }
    for (let i = 0; i < 60; i++) stepPlayer(p, i < 12 ? 1 | walkBit : 0, roomDefaults, false, hp)
    assert.ok(p.on && p.y === 0 && Math.abs(p.x - 6.5 * s) < 0.1, coordinate(p))
    travel(p, spawn(s === 1 ? 0 : 1, 'hollow'), hp)
  }
})

test('Ridgeline bots can descend the steep west face and use a gentler approach to return', () => {
  const id = 'ridgeline',
    hp = maps[id].boards.map(() => 3)
  const point = (x, z) => ({ ...spawn(0, id), x, z, y: ground(x, z, 0, id) })
  for (const seat of [0, 1]) {
    travel(point(-11.5, -3.5), spawn(seat, id), hp)
    travel(point(-7.5, 7), spawn(seat, id), hp)
  }
  travel(point(-7, -3), point(-10, -2), hp)
})

test('Oil Rig swimmers from all sides climb back to the process deck and can cross both booms', () => {
  const g = graph('oilrig')
  for (const [x, z] of [
    [21, 0],
    [23, 3.5],
    [-22, 4],
    [0, 25],
    [0, -26],
  ]) {
    const p = { ...spawn(1, 'oilrig'), x, z, y: maps.oilrig.sea.bed }
    assert.ok(travel(p, spawn(0, 'oilrig')).climbs > 0)
  }
  for (const [x, y, z] of [
    [3.56, 13.76, 41.86],
    [34.37, 20.02, -12.44],
  ]) {
    const target = g.nearest({ x, y, z })
    assert.ok(Math.abs(target.y - y) < 0.1)
    const p = spawn(0, 'oilrig')
    travel(p, target)
    travel(p, spawn(1, 'oilrig'))
  }
})

test('a challenger can step down inside the rescue launch and back onto the dock', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, 'oilrig')
    travel(p, { x: 21, y: -13.66, z: 5.94 })
    travel(p, { x: 18.5, y: -13.28, z: 3.5 })
  }
})

test('Solstice planks block sight and movement, then an opening changes the active route in just one room', () => {
  const map = maps.solstice,
    g = graph(map.id)
  const p = { ...spawn(1, map.id), x: -6, z: 11.49, yaw: -Math.PI / 2 }
  const to = { x: -3.62, z: p.z, y: 0 }
  const eyes = { ...to, y: eye }
  const closed = map.boards.map(() => 3)
  const health = [...closed]
  const column = map.boards.flatMap((b, i) => (b.x < 0 && Math.abs(b.z - p.z) < 0.01 ? [i] : []))
  assert.equal(column.length, 3)
  const route = g.path(p, to, closed)
  assert.ok(route.length > 12)
  assert.equal(clear(p, eyes, closed), false)
  const drive = navigator(map.id)
  assert.ok(drive.follow(p, to, health))
  for (const i of column.slice(0, -1)) health[i] = 0
  assert.equal(g.path(p, to, health).length, route.length)
  health[column.at(-1)] = 0
  assert.equal(clear(p, eyes, health), true)
  assert.equal(clear(p, eyes, closed), false)
  assert.ok(g.path(p, to, health).length < route.length / 2)
  assert.equal(g.path(p, to, closed).length, route.length)
  assert.ok(travel(p, to, health, drive).ticks < 60)
})

test('a silent player behind shutters gives the challenger no steering or firing information', () => {
  const game = new GodDuel('solstice')
  const [target, p] = game.players
  Object.assign(p, { x: -6, y: 0, z: 11.49, yaw: -Math.PI / 2 })
  const left = { ...target, x: -3.62, y: 0, z: 11.49 },
    right = { ...left, z: 12.59 }
  const a = challenger(game.map, fixed),
    b = challenger(game.map, fixed)
  const intact = maps.solstice.boards.map(() => 3)
  for (let i = 0; i < 40; i++) {
    const command = a(p, left, intact)
    assert.deepEqual(command, b(p, right, intact))
    assert.equal(command.fire, false)
  }
  const open = maps.solstice.boards.map((s, i) =>
    s.x < 0 && Math.abs(s.z - p.z) < 0.01 ? 0 : intact[i],
  )
  const reactions = Array.from({ length: 24 }, () => a(p, left, open).fire)
  assert.ok(reactions.indexOf(true) > 0)
  assert.equal(a(p, left, intact).fire, false)
})

function challengeTarget(id, point, noisy = false, random = fixed) {
  const game = new GodDuel(id)
  game.random = random
  game.connect(0)
  game.input(0, { type: 'ready' })
  while (game.phase === 'countdown') game.tick()
  const [target, bot] = game.players
  Object.assign(target, { x: point.x, y: point.y, z: point.z, pitch: -1.48 })
  for (let i = 1; i <= 2700 && game.phase === 'live'; i++) {
    if (noisy || point.crouched)
      game.input(0, {
        type: 'move',
        epoch: game.epoch,
        seq: i,
        k: point.crouched ? crouchBit : 0,
        yaw: Math.PI / 2,
        pitch: -1.48,
        fire: noisy && i % 43 === 1,
      })
    game.tick()
  }
  assert.equal(
    target.hp,
    0,
    id + ' failed to find ' + coordinate(point) + ' from ' + coordinate(bot),
  )
  assert.ok(game.elapsed < 2700)
  assert.ok(bot.shot > 0)
}

test('Oil Rig patrol checks both sides of the upper yard for silent crouched players', () => {
  challengeTarget('oilrig', { x: -11.78, y: rig.pad, z: -11.44, crouched: true })
  challengeTarget('oilrig', { x: -9.49, y: rig.top, z: 8.14, crouched: true })
})

test('patrol clears the chart room, machine bay and Customs office even without sound cues', () => {
  challengeTarget('solstice', { x: -0.5, y: 0, z: -16.5 })
  challengeTarget('freighter', { x: -10, y: 0, z: -27.5 })
  challengeTarget('breakwater', { x: 10, y: 3.1, z: -14.5 })
})

for (const id of Object.keys(maps).filter((id) => maps[id].ladders?.length)) {
  test(
    maps[id].name + ' search finds a silent or firing opponent on the high landing before timeout',
    () => {
      const high = [...graph(id).mounts.values()].map((m) => m.upper).sort((a, b) => b.y - a.y)[0]
      for (const noisy of [false, true]) challengeTarget(id, high, noisy)
    },
  )
}

test('a quiet target behind a stack, library shelf or boxcar door still draws a search', () => {
  // Exercise both a direct opening and a flank before the indoor sweeps.
  function direct() {
    let seed = 57027
    return () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  challengeTarget('highline', { x: -2.5, y: 0.57, z: 2 }, false, direct())
  challengeTarget('hollow', { x: -10.5, y: 0, z: -1.5 }, false, direct())
  challengeTarget('vault', { x: 12.5, y: 0, z: -9.5 })
  challengeTarget('flare', { x: -12.5, y: 0, z: -11 })
  challengeTarget('oilrig', { x: 9.5, y: 3.91, z: 15.5 })
})

test('Highline bots clear the side of the bridge stair before braking over the car roof', () => {
  const boards = maps.highline.boards.map(() => 3)
  for (const low of [0, crouchBit]) {
    const bot = { ...spawn(0, 'highline'), x: -3.5, y: 5.33, z: 1, yaw: Math.PI / 2 }
    const drive = navigator(bot.map)
    travel(bot, { x: -1.5, y: 3.72, z: 3.5 }, boards, {
      follow(...args) {
        const command = drive.follow(...args)
        if (command) command.k |= low
        return command
      },
    })
  }
})
