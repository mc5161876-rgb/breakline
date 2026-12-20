import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { radius } from '../public/arena.js'
import { movementSounds } from '../public/contacts.js'
import { stepPlayer } from '../public/duel.js'
import { griddy, griddyDistance } from '../public/emotes.js'
import { maps } from '../public/maps.js'

const dance = { emote: griddy.id }
function move(g, i, input) {
  const { seq, yaw, pitch, life, knife, karambit, sidearm } = g.players[i]
  g.input(i, {
    type: 'move',
    epoch: g.epoch,
    seq: seq + 1,
    life,
    yaw,
    pitch,
    knife,
    karambit,
    sidearm,
    ...input,
  })
}
function tick(g, count) {
  while (count-- > 0) g.tick()
}
function practice(map) {
  const g = new Game(map)
  g.random = () => 0.5
  g.connect(0)
  g.input(0, { type: 'settings', values: { grenades: true } })
  g.setPractice(0, 'still')
  return g
}
function countdown(mode) {
  const g = new Game('flare', 1, mode)
  g.random = () => 0
  g.connect(0)
  g.connect(1)
  for (const i of [0, 1]) g.input(i, { type: 'ready', epoch: g.epoch })
  return g
}
function idle(p) {
  assert(!('emote' in p || 'emoteTick' in p))
}

test('sixteen heel strikes advance about six metres, independent of room and knife speed', () => {
  for (const knife of [false, true]) {
    const g = practice('mercato')
    g.input(0, { type: 'settings', values: { speed: knife ? 8 : 3, knifeBoost: 40 } })
    move(g, 0, { knife })
    g.tick()
    const p = g.players[0]
    const { x, y, z, ammo } = p
    const contacts = []
    const sound = movementSounds((name, cue) => contacts.push([name, cue.foot % 2, p.emoteTick]))
    move(g, 0, { ...dance, emoteTick: 999, seat: 1 })
    // The server advances and finishes even if no more packets arrive.
    for (let i = 0; i < griddy.ticks; i++) {
      const previous = { ...p }
      g.tick()
      assert.equal(g.state().players[0].emote, griddy.id)
      assert.equal(p.emoteTick, i)
      assert.deepEqual([p.x, p.y, p.ammo], [x, y, ammo])
      assert(Math.abs(z - p.z - griddyDistance(i)) < 1e-8)
      assert(previous.z >= p.z && previous.z - p.z <= 0.95 / 60 + 1e-8)
      sound(0, p, previous, {}, g.map, (i * 1000) / 60)
    }
    assert.deepEqual(
      contacts,
      Array.from({ length: 16 }, (_, i) => ['step', i % 2, 22 + i * 24]),
    )
    assert(Math.abs(z - p.z - 6.08) < 0.001)
    const end = p.z
    g.tick()
    idle(p)
    idle(g.players[1])
    assert.equal(p.z, end)
  }
})

test('the predicted route agrees with the room through turns, a stop and a fresh start', () => {
  const g = practice('mercato')
  const p = g.players[0]
  const local = { ...p }
  const { x, z } = p
  for (let i = 0; i < 175; i++) {
    const cmd = { k: 0, knife: false, sidearm: false, yaw: i < 60 ? 0 : -Math.PI / 2 }
    if (i === 0 || i === 140) cmd.emote = griddy.id
    if (i === 120) cmd.emote = 'stop'
    local.yaw = cmd.yaw
    stepPlayer(local, cmd.k, g.config, cmd.knife, g.boards, cmd)
    move(g, 0, cmd)
    g.tick()
    for (const key of ['x', 'y', 'z', 'vx', 'vz', 'gait', 'bloom', 'emote', 'emoteTick'])
      assert.equal(local[key], p[key], key + ' at ' + i)
    if (i === 59) assert(p.x === x && p.z < z - 0.7)
    if (i === 120) assert(p.x > x + 0.9 && !p.emote && !p.vx && !p.vz)
  }
  assert.equal(p.emoteTick, 34)
})

test('collision stops the dance at cover and at a drop, without sliding or floating', () => {
  const g = practice()
  const p = g.players[0]
  const box = maps[g.map].boxes.find((b) => b.material === 'hub')
  const edge = box.z + box.d / 2 + radius
  Object.assign(p, { x: box.x, z: edge + 0.3 })
  move(g, 0, dance)
  tick(g, 60)
  idle(p)
  assert(p.z >= edge && p.z < edge + 0.02 && p.on && !p.vz)
  Object.assign(p, { y: box.y + box.h, z: edge - 0.3, yaw: Math.PI })
  move(g, 0, dance)
  g.tick()
  assert.equal(p.emote, griddy.id)
  while (p.emote) g.tick()
  assert(!p.on && p.vy < 0 && p.z > edge && !p.vz)
})

test('batched taps toggle once each, with a separate stop for closing the controls', () => {
  const g = practice()
  const p = g.players[0]
  for (const emote of [true, ['griddy'], 'constructor', 'other', 'stop']) {
    move(g, 0, { emote })
    g.tick()
    idle(p)
  }
  move(g, 0, { ...dance, epoch: g.epoch - 1 })
  g.tick()
  idle(p)
  for (const end of [dance, { emote: 'stop' }]) {
    const base = p.seq
    for (let n = 1; n <= 12; n++) {
      const input = { seq: base + n, ...(n === 1 ? dance : n === 3 ? end : {}) }
      move(g, 0, input)
      move(g, 0, input)
    }
    g.tick()
    assert.equal(p.emote, griddy.id)
    tick(g, 7)
    idle(p)
    assert.equal(p.seq, base + 12)
  }
})

test('movement, weapon and utility commands interrupt on the same tick with normal results', () => {
  for (const action of [
    { k: 1 },
    { k: 16 },
    { fire: true },
    { scoped: true },
    { reload: true },
    { sidearm: true },
    { knife: true },
    { swing: true },
    { karambit: true },
    { utilitySlot: 0 },
    { throwSlot: 1 },
    { emote: 'stop' },
    dance,
  ]) {
    const control = practice()
    const g = practice()
    if (action.swing || action.karambit) {
      move(g, 0, { knife: true })
      g.tick()
    }
    move(g, 0, dance)
    tick(g, 60)
    const { emote, emoteTick, ...samePlace } = g.players[0]
    assert.equal(emote, griddy.id)
    assert.equal(emoteTick, 59)
    // Compare the interrupt with the same command from rest. No residual
    // forward velocity should leak into the first step, jump or shot.
    Object.assign(control.players[0], structuredClone(samePlace), { vx: 0, vz: 0 })
    move(control, 0, action.emote ? {} : action)
    control.tick()
    move(g, 0, action)
    g.tick()
    idle(g.players[0])
    assert.deepEqual(g.state(), control.state(), JSON.stringify(action))
  }
})

test('busy and airborne players cannot queue a dance for later', () => {
  for (const action of [{ k: 1 }, { k: 16 }, { reload: true }, { throwSlot: 0 }]) {
    const g = practice()
    move(g, 0, { ...dance, ...action })
    g.tick()
    idle(g.players[0])
    move(g, 0, dance)
    g.tick()
    idle(g.players[0])
    tick(g, 120)
    idle(g.players[0])
  }
})

test('either live seat can emote and remains vulnerable until death, respawn or a round change', () => {
  const g = countdown('flag')
  tick(g, g.ticks)
  for (const i of [0, 1]) move(g, i, dance)
  g.tick()
  assert.ok(g.players.every((p) => p.emote === griddy.id))
  assert.equal(g.damage(1, 100), 100)
  idle(g.players[1])
  tick(g, g.players[1].respawnTicks)
  assert.equal(g.players[1].life, 1)
  move(g, 1, { ...dance, life: 0 })
  g.tick()
  idle(g.players[1])
  assert.equal(g.players[0].emote, griddy.id)
  g.finish(0)
  g.players.forEach(idle)
  const solo = practice()
  move(solo, 0, dance)
  solo.tick()
  solo.disconnect(0)
  idle(solo.players[0])
})

test('Infected starts only after the countdown, then a throw interrupts the infected player', () => {
  const g = countdown('infected')
  move(g, 0, dance)
  g.tick()
  idle(g.players[0])
  tick(g, g.ticks)
  assert(g.players[0].infected)
  for (const i of [0, 1]) move(g, i, dance)
  g.tick()
  assert.ok(g.players.every((p) => p.emote === griddy.id))
  move(g, 0, { throwKnife: true })
  g.tick()
  idle(g.players[0])
  assert(g.players[0].toss)
  assert.equal(g.players[1].emote, griddy.id)
})
