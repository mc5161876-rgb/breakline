import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { bladeReach, strikeTick, swingTicks } from '../public/duel.js'
import { blades } from '../public/blade-catalog.js'
import { bladeInput } from '../public/blade-input.js'
import { dt, move, trace } from '../public/arena.js'
import { chestHeight, crouchBit, crouchTicks, eyeHeight } from '../public/stance.js'
import { maps } from '../public/maps.js'
import { actionHint } from '../public/context-hint.js'

function ticks(g, n) {
  while (n-- > 0) g.tick()
}
function duel(id = 'vault', n = 1, start = true) {
  const g = new Game(id, n)
  g.players.forEach((_, i) => g.connect(i))
  g.players.forEach((_, i) => g.input(i, { type: 'ready', epoch: g.epoch }))
  assert.equal(g.phase, 'countdown')
  if (start) {
    g.ticks = 1
    g.tick()
    assert.equal(g.phase, 'live')
  }
  return g
}
function place(g, i, x, z, yaw = 0, y = 0) {
  return Object.assign(g.players[i], { x, y, z, yaw, pitch: 0, on: true, vx: 0, vy: 0, vz: 0 })
}
function command(g, i, extra = {}) {
  const p = g.players[i]
  g.input(i, {
    type: 'move',
    epoch: g.epoch,
    seq: p.seq + 1,
    yaw: p.yaw,
    pitch: p.pitch,
    k: 0,
    knife: true,
    ...extra,
  })
}
const swing = (g, i = 0, extra) => command(g, i, { swing: true, ...extra })
const atWindow = (g, side = 1, d = 1.12) =>
  place(g, 0, -8.15 + side * d, -8.925, (side * Math.PI) / 2)
const keys = (id) => ({ melee: 'V', fire: 'LMB' })[id] || id

test('quick melee or an equipped blade opens only the chosen column at contact, from either side', () => {
  for (const side of [-1, 1]) {
    const g = duel(),
      other = duel()
    const p = atWindow(g, side, 0.84)
    const rival = place(g, 1, -8.15 - side * 0.8, -8.925, -p.yaw)
    const ammo = p.ammo
    assert.match(actionHint(p, g.boards, keys, false, false, false), /^V /)
    assert.match(actionHint(p, g.boards, keys, false, true, false), /^LMB /)
    swing(g, 0, { fire: true })
    ticks(g, strikeTick)
    assert.ok(g.boards.every((n) => n === 3))
    assert.equal(p.swing, swingTicks - strikeTick + 1)
    g.tick()
    assert.equal(p.breaches, 1)
    assert.equal(rival.hp, 100)
    assert.equal(p.ammo, ammo)
    assert.deepEqual(g.boards.slice(0, 6), [0, 0, 0, 3, 3, 3])
    assert.ok(other.boards.every((n) => n === 3))
    assert.equal(actionHint(p, g.boards, keys, false, true, false), undefined)
    g.reset('countdown')
    assert.ok(g.boards.every((n) => n === 3))
    assert.ok(!g.players[0].breaches)
  }
})

test('a broad shutter stops a player until the struck lane is open', () => {
  const g = duel('solstice')
  const b = maps.solstice.boards[0]
  const p = place(g, 0, b.x - 1, b.z, -Math.PI / 2)
  for (let k = 0; k < 24; k++) move(p, 1, 5.6, g.boards)
  assert.ok(p.x < b.x - 0.3)
  p.vx = p.vz = 0
  swing(g)
  ticks(g, strikeTick + 1)
  assert.deepEqual(g.boards.slice(0, 6), [0, 0, 0, 3, 3, 3])
  for (let k = 0; k < 21; k++) move(p, 1, 5.6, g.boards)
  assert.ok(p.x > b.x + 0.65)
  place(g, 0, b.x - 1, maps.solstice.boards[3].z, -Math.PI / 2)
  for (let k = 0; k < 24; k++) move(p, 1, 5.6, g.boards)
  assert.ok(p.x < b.x - 0.3)
})

test('transverse Oil Rig shutters use the current direction, height and view at contact', () => {
  const g = duel('oilrig')
  const b = maps.oilrig.boards[0]
  const p = place(g, 0, b.x, b.z + 1, Math.PI, 3.91)
  swing(g)
  ticks(g, strikeTick)
  command(g, 0, { yaw: 0 })
  g.tick()
  assert.equal(p.breaches, 1)
  assert.deepEqual(g.boards.slice(0, 6), [0, 0, 0, 3, 3, 3])
})

test('weapon changes, turns, distance, countdown and forged inputs cannot sneak in a hit', () => {
  for (const change of [{ knife: false }, { karambit: true }, { yaw: 0 }]) {
    const g = duel()
    atWindow(g)
    swing(g)
    ticks(g, 4)
    command(g, 0, change)
    g.tick()
    swing(g)
    ticks(g, strikeTick + 1)
    assert.ok(g.boards.every((n) => n === 3))
  }
  for (const changes of [
    { knife: false, swing: true },
    { swing: 'true' },
    { epoch: -1 },
    { seq: 0 },
  ]) {
    const g = duel()
    atWindow(g)
    swing(g, 0, changes)
    ticks(g, swingTicks)
    assert.ok(g.boards.every((n) => n === 3))
  }
  const g = duel('vault', 1, false)
  atWindow(g)
  swing(g)
  g.ticks = 1
  ticks(g, swingTicks)
  assert.ok(g.boards.every((n) => n === 3))
  const p = atWindow(g, 1, bladeReach + 0.12)
  assert.equal(actionHint(p, g.boards, keys, false, false, false), undefined)
  swing(g)
  ticks(g, swingTicks)
  assert.ok(g.boards.every((n) => n === 3))
})

for (const { id, curved } of blades) {
  test(id + ' has a single hit per full swing and credits the equipped blade', () => {
    const g = duel()
    g.appearance[0] = { style: 'Delta', [curved ? 'ring' : 'blade']: id }
    const p = place(g, 0, -5, 4),
      q = place(g, 1, -5, 2.5)
    const hold = (count) => {
      while (count-- > 0) {
        swing(g, 0, { karambit: curved })
        g.tick()
      }
    }
    hold(strikeTick)
    assert.equal(q.hp, 100)
    hold(1)
    assert.equal(q.hp, 40)
    assert.equal(p.bladeHits, 1)
    hold(swingTicks - 1)
    assert.equal(q.hp, 40)
    hold(1)
    assert.equal(q.hp, 0)
    assert.equal(p.bladeHits, 2)
    assert.equal(q.fatal.weapon, id)
    assert.equal(g.winner, 0)
  })
}

test('a direct cut between standing and crouching players tolerates steep pitch only', () => {
  for (const kneeling of [0, 1]) {
    const g = duel()
    const p = place(g, 0, 1, -3)
    const q = place(g, 1, 1, kneeling === 1 ? -3.8 : -3.5, Math.PI)
    command(g, kneeling, { k: crouchBit })
    ticks(g, crouchTicks)
    assert.equal(g.players[kneeling].crouch, 1)
    const targetY = kneeling === 1 ? chestHeight(q) : eyeHeight(q)
    p.pitch = Math.atan2(targetY - eyeHeight(p), p.z - q.z)
    assert.ok(Math.abs(p.pitch) > 0.7)
    assert.equal(trace(p, q, undefined, g.boards).hit, true)
    swing(g, 0, { k: kneeling === 0 ? crouchBit : 0 })
    ticks(g, strikeTick)
    assert.equal(q.hp, 100)
    g.tick()
    assert.equal(q.hp, 40)
    assert.equal(p.bladeHits, 1)
  }
})

test('a steep cut still respects yaw, a missed ray and solid cover', () => {
  for (const [reason, x, fromZ, toZ, yaw, pitch] of [
    ['yaw', 1, -3, -3.52, 0.82, -0.83],
    ['miss', 1, -3, -4.65, 0, -1.24],
    ['cover', -1.38, -2.951, -4.75, 0, -0.83],
  ]) {
    const g = duel()
    const p = place(g, 0, x, fromZ, yaw)
    const q = place(g, 1, x, toZ, Math.PI)
    command(g, 1, { k: crouchBit })
    ticks(g, crouchTicks)
    p.pitch = pitch
    assert.equal(trace(p, q, undefined, g.boards).hit, reason === 'yaw', reason)
    swing(g)
    ticks(g, swingTicks)
    assert.equal(q.hp, 100, reason)
    assert.equal(p.bladeHits ?? 0, 0, reason)
  }
})

test('armor, allies, mutual knockouts and an opponent stepping out of reach', () => {
  const g = duel('vault', 2)
  const p = place(g, 0, -5, 4),
    q = place(g, 1, -5, 2.5)
  const ally = place(g, 2, -5, 3.2)
  swing(g)
  ticks(g, swingTicks)
  assert.equal(ally.hp, 100)
  assert.equal(q.hp, 100)
  place(g, 2, -5, 7)
  q.armor = 25
  swing(g)
  ticks(g, swingTicks)
  assert.equal(q.armor, 0)
  assert.equal(q.hp, 65)
  swing(g)
  q.z = 2
  ticks(g, swingTicks)
  assert.equal(q.hp, 65)
  assert.equal(p.bladeHits, 1)
  const both = duel()
  place(both, 0, -5, 4).hp = 45
  place(both, 1, -5, 2.5, Math.PI).hp = 45
  swing(both, 0)
  swing(both, 1)
  ticks(both, strikeTick + 1)
  assert.deepEqual(
    both.players.map((a) => a.hp),
    [0, 0],
  )
  assert.equal(both.winner, -1)
})

test('a held cut repeats smoothly, recovery buffers one late tap and switch or death clears it', () => {
  const hits = []
  const trigger = bladeInput((now) => {
    hits.push(now)
    return true
  })
  const cycle = swingTicks * dt * 1000
  assert.ok(trigger.press(0, true))
  assert.ok(!trigger.step(cycle - 1))
  assert.ok(trigger.step(cycle))
  trigger.release()
  trigger.press(cycle + 80)
  assert.ok(!trigger.step(2 * cycle))
  assert.ok(trigger.press(2 * cycle))
  for (let i = 1; i <= 4; i++) trigger.press(3 * cycle - 20 * i)
  trigger.release()
  assert.ok(trigger.step(3 * cycle + 1))
  assert.ok(!trigger.step(4 * cycle + 1))
  assert.equal(hits.length, 4)
  trigger.press(4 * cycle + 2, true)
  trigger.cancel()
  assert.ok(!trigger.step(5 * cycle + 10))
  trigger.cancel(true)
  assert.ok(trigger.press(1))
})
