import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { radius } from '../public/arena.js'
import { movementSounds } from '../public/contacts.js'
import { stepPlayer } from '../public/duel.js'
import { emoteList, emoteRecoveryTicks, griddy, griddyDistance } from '../public/emotes.js'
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

test('heel strikes continue across the wrap, independent of room and knife speed', () => {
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
    // The server keeps advancing even if no more packets arrive.
    for (let i = 0; i <= griddy.ticks + 24; i++) {
      const previous = { ...p }
      g.tick()
      assert.equal(g.state().players[0].emote, griddy.id)
      assert.equal(p.emoteTick, i)
      assert.deepEqual([p.x, p.y, p.ammo], [x, y, ammo])
      assert(Math.abs(z - p.z - griddyDistance(i, true)) < 1e-8)
      assert(previous.z >= p.z && previous.z - p.z <= 0.95 / 60 + 1e-8)
      sound(0, p, previous, {}, g.map, (i * 1000) / 60)
    }
    assert.deepEqual(
      contacts,
      Array.from({ length: 18 }, (_, i) => ['step', i % 2, 22 + i * 24]),
    )
    assert(Math.abs(z - p.z - 6.65) < 0.001)
    const end = p.z
    move(g, 0, { emote: 'stop' })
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
    if (i === 0 || i === 141) cmd.emote = griddy.id
    if (i === 120) cmd.emote = 'stop'
    local.yaw = cmd.yaw
    stepPlayer(local, cmd.k, g.config, cmd.knife, g.boards, cmd)
    move(g, 0, cmd)
    g.tick()
    for (const key of [
      'x',
      'y',
      'z',
      'vx',
      'vz',
      'gait',
      'bloom',
      'emote',
      'emoteTick',
      'emoteRecovery',
    ])
      assert.equal(local[key], p[key], key + ' at ' + i)
    if (i === 59) assert(p.x === x && p.z < z - 0.7)
    if (i === 120) assert(p.x > x + 0.9 && !p.emote && !p.vx && !p.vz)
  }
  assert.equal(p.emoteTick, 33)
})

test('cover blocks travel without stopping the loop, but a drop interrupts it', () => {
  const g = practice()
  const p = g.players[0]
  const box = maps[g.map].boxes.find((b) => b.material === 'hub')
  const edge = box.z + box.d / 2 + radius
  Object.assign(p, { x: box.x, z: edge + 0.3 })
  move(g, 0, dance)
  tick(g, griddy.ticks * 3)
  assert.equal(p.emote, griddy.id)
  assert(p.z >= edge && p.z < edge + 0.02 && p.on && !p.vz)
  move(g, 0, { emote: 'stop' })
  tick(g, emoteRecoveryTicks)
  Object.assign(p, { y: box.y + box.h, z: edge - 0.3, yaw: Math.PI })
  move(g, 0, dance)
  g.tick()
  assert.equal(p.emote, griddy.id)
  tick(g, 34)
  idle(p)
  assert(p.emoteRecovery)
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
    tick(g, emoteRecoveryTicks)
  }
})

test('interrupts consume 350 ms of actions while accepting aim and acknowledgements', () => {
  assert.equal(emoteRecoveryTicks, 21)
  for (const action of [
    { k: 1 },
    { k: 16 },
    { k: 64 },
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
    { emote: emoteList[1].id },
    dance,
  ]) {
    const g = practice()
    if (action.swing || action.karambit) {
      move(g, 0, { knife: true })
      g.tick()
    }
    move(g, 0, dance)
    tick(g, 60)
    const p = g.players[0]
    assert.equal(p.emoteTick, 59)
    const { x, y, z, seq, knife, ammo, utilities } = structuredClone(p)
    for (let remaining = emoteRecoveryTicks; remaining > 0; remaining--) {
      const input =
        remaining === emoteRecoveryTicks
          ? action
          : { ...action, k: 17, fire: true, emote: griddy.id, emoteRecovery: 0 }
      move(g, 0, { ...input, yaw: remaining / 10 })
      g.tick()
      idle(p)
      assert.equal(g.state().players[0].emoteRecovery, remaining, JSON.stringify(action))
      assert.equal(p.yaw, remaining / 10)
      assert.equal(p.seq, seq + 1 + emoteRecoveryTicks - remaining)
      assert.deepEqual([p.x, p.y, p.z, p.vx, p.vz], [x, y, z, 0, 0])
      assert.deepEqual([p.ammo, p.knife, p.utilities], [ammo, knife, utilities])
      assert(!p.shot && !p.reload && !p.swing && !p.karambit && !p.sidearm && !p.scoped)
      assert(!p.crouch && !p.utility && !p.throwRecovery && !g.effects.length)
    }
    move(g, 0, { k: 17, fire: true, knife: false })
    g.tick()
    assert(!p.emoteRecovery)
    assert.equal(p.shot, 1)
    assert(!p.on && p.y > y && p.z < z)
  }
})

test('a batch cannot accelerate the timer or leave a delayed cut, throw or shot', () => {
  const g = practice()
  const p = g.players[0]
  move(g, 0, { knife: true })
  g.tick()
  move(g, 0, dance)
  g.tick()
  assert.equal(p.emote, griddy.id)
  for (let n = 1; n <= 16; n++) {
    move(g, 0, {
      seq: p.seq + n,
      swing: true,
      fire: true,
      throwSlot: 0,
      emoteRecovery: 0,
    })
  }
  g.tick()
  assert.equal(p.emoteRecovery, emoteRecoveryTicks)
  tick(g, emoteRecoveryTicks + 5)
  assert(!p.emoteRecovery && !p.swing && !p.shot && !g.effects.length)
  assert(!g.queuedCut[0] && p.utilities[0])
  move(g, 0, { swing: true })
  g.tick()
  assert(p.swing)
})

test('standalone reload and appearance packets cannot clear or shorten recovery', () => {
  for (const request of [
    { type: 'reload' },
    { type: 'appearance', style: 'Delta', suppressed: true },
  ]) {
    const g = practice()
    const p = g.players[0]
    move(g, 0, dance)
    g.tick()
    g.input(0, { ...request, epoch: g.epoch })
    idle(p)
    assert.equal(p.emoteRecovery, emoteRecoveryTicks)
    for (let n = 1; n < emoteRecoveryTicks; n++) {
      g.input(0, { type: 'reload', epoch: g.epoch })
      move(g, 0, { fire: true })
      g.tick()
      assert(!p.reload && !p.shot)
      assert.equal(p.emoteRecovery, emoteRecoveryTicks - n)
    }
    move(g, 0, { fire: true })
    g.tick()
    assert.equal(p.shot, 1)
  }
})

test('trigger edges during recovery cannot bank a semiautomatic shot', () => {
  const g = practice()
  const p = g.players[0]
  move(g, 0, { sidearm: true })
  g.tick()
  move(g, 0, dance)
  g.tick()
  assert.equal(p.emote, griddy.id)
  for (let n = 0; n < emoteRecoveryTicks + 10; n++) {
    move(g, 0, { fire: true })
    g.tick()
    assert(!p.shot)
  }
  move(g, 0, {})
  g.tick()
  move(g, 0, { fire: true })
  g.tick()
  assert.equal(p.shot, 1)
})

test('a death during recovery clears the lock before respawn', () => {
  const g = countdown('flag')
  tick(g, g.ticks)
  move(g, 0, dance)
  g.tick()
  move(g, 0, { k: 16 })
  g.tick()
  assert(g.players[0].emoteRecovery)
  g.damage(0, 100)
  assert(!g.players[0].emoteRecovery)
  tick(g, g.players[0].respawnTicks)
  move(g, 0, dance)
  g.tick()
  assert.equal(g.players[0].emote, griddy.id)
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
  for (let n = 0; n < emoteRecoveryTicks; n++) {
    move(g, 0, { throwKnife: true, insert: true, swing: true })
    g.tick()
    idle(g.players[0])
    assert(!g.players[0].toss && !g.players[0].insertUsed && !g.players[0].swing)
  }
  move(g, 0, { throwKnife: true })
  g.tick()
  assert(g.players[0].toss)
  assert.equal(g.players[1].emote, griddy.id)
})
