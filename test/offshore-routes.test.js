import test from 'node:test'
import assert from 'node:assert/strict'
import { graph, navigator } from '../bot-navigation.js'
import { Game } from '../game.js'
import { eye, move, spawn, trace } from '../public/arena.js'
import { strikeTick } from '../public/duel.js'
import { maps, armorSpots } from '../public/maps.js'
import { headCenter } from '../public/pose.js'
import { rig } from '../public/oilrig.js'
import { controlLevel, crownLevel } from '../public/flare.js'
import { viewsFor } from '../public/views.js'
import { climb, walkTo } from './route-controls.js'

function live(map) {
  const g = new Game(map)
  for (const i of [0, 1]) g.connect(i)
  for (const i of [0, 1]) g.input(i, { type: 'ready', epoch: g.epoch })
  while (g.phase === 'countdown') g.tick()
  assert.equal(g.phase, 'live')
  return g
}

function ladder(map, name, side = 0) {
  const l = maps[map].ladders.filter((l) => l.name === name)[side]
  assert(l, name)
  return l
}

function approach(id, l, distance = 0.89) {
  return { ...spawn(0, id), x: l.x - distance * l.dx, y: l.bottom, z: l.z - distance * l.dz }
}

for (const id of ['oilrig', 'flare']) {
  test(id + ' climbers step onto a real deck at every crest', () => {
    for (const l of maps[id].ladders) {
      const p = approach(id, l)
      move(p, 0)
      assert.equal(p.y, l.bottom, l.name + ' has no approach')
      climb(p, l)
      walkTo(p, l.x + l.dx * 0.68, l.z + l.dz * 0.68, l.top)
    }
  })

  test(id + ' camera bookmarks have clear eyes and solid footing', () => {
    for (const { name, x, y, z, yaw, pitch } of viewsFor(id)) {
      const p = { ...spawn(0, id), x, y: y - eye, z, yaw, pitch }
      for (let i = 0; i < 36; i++) move(p, 0)
      assert(p.on && Math.abs(p.y + eye - y) < 0.001, name + ' must be a standable position')
      assert(trace(p).distance > 1, name + ' sees a wall up close')
    }
  })

  test(id + ' armor can only be collected on the active floor', () => {
    const g = live(id),
      p = g.players[0],
      spot = armorSpots[id]
    Object.assign(p, spot, { y: id === 'oilrig' ? rig.swim : 0 })
    g.tick()
    assert.deepEqual(g.armorSpot, spot)
    // At the well the upper galleries have an actual opening over the pickup.
    Object.assign(p, spot)
    g.tick()
    assert.equal(g.armorSpot, null)
    assert(p.armor > 0)
  })
}

test('all Oil Rig flights accept a continuous run up and back down', () => {
  for (const { x, z, dx, dz, len, y, h } of maps.oilrig.flights) {
    const p = { ...spawn(0, 'oilrig'), x: x - 0.58 * dx, y, z: z - 0.58 * dz }
    walkTo(p, x + dx * (len + 0.51), z + dz * (len + 0.51), h)
    walkTo(p, x - dx * 0.51, z - dz * 0.51, y)
  }
})

test('the fuel bridge connects the pad and stack ladder without a jump or drop', () => {
  const map = 'oilrig'
  const pad = { x: -15.25, y: rig.pad, z: -11.52 }
  const roof = { x: -4.84, y: rig.top + 4.39, z: pad.z }
  for (const [start, end] of [
    [pad, roof],
    [roof, pad],
  ]) {
    const p = { ...spawn(0, map), ...start }
    walkTo(p, end.x, end.z, end.y)
    if (end === roof) climb(p, ladder(map, 'Exhaust gantry'))

    // A path via a lower ladder would still reach the destination. Check
    // the runner actually stays on the high crossing in both directions.
    const q = { ...spawn(1, map), ...start }
    const drive = navigator(map)
    for (let tick = 0; tick < 180; tick++) {
      const cmd = drive.follow(q, end)
      if (!cmd) break
      Object.assign(q, { yaw: cmd.yaw, pitch: cmd.pitch })
      move(q, cmd.k)
      assert(q.on && !q.climbing && q.y >= rig.pad)
    }
    assert(Math.hypot(q.x - end.x, q.y - end.y, q.z - end.z) < 0.36)
  }
})

test('the fuel cabinet protects against the office roof but leaves a counter from the crane', () => {
  const player = { ...spawn(0, 'oilrig'), x: -11.78, y: rig.pad, z: -11.44 }
  const roof = { ...spawn(1, 'oilrig'), x: -9.05, y: rig.top + 3.09, z: 8.33 }
  const crane = { ...spawn(1, 'oilrig'), x: 10, y: rig.race, z: -12.52 }
  for (const p of [player, roof, crane]) {
    move(p, 0)
    assert(p.on)
  }
  function shot(p) {
    const h = headCenter(player)
    const aim = [h.x - p.x, h.y - p.y - eye, h.z - p.z]
    const distance = Math.hypot(...aim)
    return trace(
      p,
      player,
      aim.map((v) => v / distance),
    )
  }
  assert(shot(roof).headshot)
  player.crouch = 1
  assert(!shot(roof).hit)
  assert(shot(crane).headshot)
})

test('both muster points connect to the process deck by the full switchback', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1
    const p = spawn(seat, 'oilrig')
    walkTo(p, 11.26 * s, 14.22 * s, 0)
    walkTo(p, 11.26 * s, 4.63 * s, rig.middle)
    walkTo(p, 8.07 * s, 4.63 * s, rig.middle)
    walkTo(p, 8.07 * s, 13.63 * s, rig.top)
  }
})

test('the rescue launch can be boarded from the sea and crossed onto the dock', () => {
  const l = ladder('oilrig', 'Rescue launch'),
    p = approach('oilrig', l)
  climb(p, l)
  walkTo(p, 18.22, l.z, rig.dock)
  walkTo(p, 18.22, 10.55, rig.dock)
})

test('both cab ladders land in open doorways and connect through the controls', () => {
  for (const side of [0, 1]) {
    const l = ladder('oilrig', 'Crane cab', side),
      p = approach('oilrig', l)
    climb(p, l)
    walkTo(p, 11.23, -11.97, rig.race)
    if (side) walkTo(p, 11.23, -10.11, rig.race)
    else walkTo(p, 8.5, -11.97, rig.race)
  }
})

test('a quick melee in the cab opens a firing line across the west shutter at contact', () => {
  const g = live('oilrig')
  const p = Object.assign(g.players[0], {
    x: 10.05,
    z: -13.386,
    y: rig.race,
    yaw: Math.PI / 2,
    pitch: 0,
  })
  const hit = () => trace(p, null, undefined, g.boards)
  const b = hit().board
  assert.notEqual(b, undefined)
  const ammo = p.ammo
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    seq: p.seq + 1,
    yaw: p.yaw,
    pitch: p.pitch,
    k: 0,
    knife: true,
    swing: true,
  })
  for (let i = 0; i < strikeTick; i++) g.tick()
  assert.equal(hit().board, b)
  g.tick()
  assert.equal(p.breaches, 1)
  assert.equal(p.ammo, ammo)
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    seq: p.seq + 1,
    yaw: p.yaw,
    pitch: 0,
    k: 0,
    knife: false,
  })
  g.tick()
  assert(!p.knife)
  assert.equal(g.boards[b], 0)
  assert.equal(hit().board, undefined)
  assert(hit().distance > 8)
})

test('both exposed booms are walkable out and back', () => {
  const l = ladder('oilrig', 'Crane arm'),
    p = approach('oilrig', l)
  climb(p, l)
  walkTo(p, 11.45, -14.02, rig.cab)
  walkTo(p, 11.45, -12.42, rig.cab)
  walkTo(p, 34.77, -12.42, rig.cab + 4.78)
  walkTo(p, 11.45, -12.42, rig.cab)
  const q = { ...spawn(0, 'oilrig'), x: 3.56, z: 15.79, y: rig.top }
  walkTo(q, 3.56, 41.96, rig.top + 5.94)
  walkTo(q, 3.56, 15.79, rig.top)
})

test('the stack climb avoids the chimneys and continues up to the exhaust gantry', () => {
  const l = ladder('oilrig', 'Stack house'),
    p = approach('oilrig', l)
  climb(p, l)
  walkTo(p, l.x, -10.98, l.top)
  const r = ladder('oilrig', 'Exhaust gantry')
  walkTo(p, r.x, -11.48, l.top)
  climb(p, r)
  walkTo(p, r.x, -13.24, rig.crown)
})

test('Flare control room and oil derrick crown form a continuous ladder route', () => {
  const l = ladder('flare', 'Control room', 1),
    p = approach('flare', l)
  climb(p, l)
  walkTo(p, 0, 0.24, controlLevel)
  walkTo(p, 2.94, 0.24, controlLevel)
  walkTo(p, 2.94, 1.83, controlLevel)
  walkTo(p, 3.12, 3.331, controlLevel)
  const upper = ladder('flare', 'Crown', 1)
  walkTo(p, upper.x, 3.15, controlLevel)
  climb(p, upper)
  walkTo(p, 0.5, 0.23, crownLevel)
})

test('Flare can be crossed from the pump house stairs to the open derrick booth via the flag', () => {
  const mid = maps.flare.deck.top
  const p = { ...spawn(0, 'flare'), x: 13.89, z: 4.82 }
  walkTo(p, 13.89, 14.36, mid)
  walkTo(p, 12.5, 15.03, mid)
  walkTo(p, 10.22, 15.06, mid)
  walkTo(p, 9.46, 0, mid)
  p.pitch = -0.5 // Pass under the ladder before doubling back.
  walkTo(p, 0, 0, mid)
  walkTo(p, 3.975, 0.24, mid)
  const l = ladder('flare', 'Control room', 1)
  climb(p, l)
  walkTo(p, 0, 0, controlLevel)
  walkTo(p, -7.98, 0, mid)
})

test('the fuel bridge, flare boom, control platform and derrick crown cannot shoot into either start', () => {
  for (const id of ['flare', 'oilrig']) {
    const { players } = new Game(id, 4)
    const health = maps[id].boards.map(() => 0)
    const spots =
      id === 'oilrig'
        ? maps.oilrig.structures
            .filter((b) => b.detail === 'rig-flare' || (b.walkable && b.z > 41))
            .flatMap((b) => [-0.4, 0, 0.4].map((t) => ({ x: b.x + t * b.w, z: b.z, y: b.y + b.h })))
        : graph(id).points.filter((p) => p.y >= controlLevel)
    assert(spots.length > 80)
    if (id === 'oilrig') {
      const bridge = graph(id).points.filter(
        (p) => p.x > -13.22 && p.x < -6.445 && Math.abs(p.z + 11.52) < 1.18 && p.y >= rig.pad,
      )
      assert(bridge.length > 20)
      spots.push(...bridge)
    }
    for (const { x, y, z } of spots) {
      const a = { ...spawn(0, id), x, y, z }
      for (const b of players)
        for (const h of [0.05, 0.85, 1.36, eye]) {
          const v = [b.x - x, b.y + h - y - eye, b.z - z],
            len = Math.hypot(...v)
          assert.equal(
            trace(
              a,
              b,
              v.map((n) => n / len),
              health,
            ).hit,
            false,
            id + ' exposes seat ' + b.seat + ' from ' + [x, y, z] + ' at ' + h,
          )
        }
    }
  }
})
