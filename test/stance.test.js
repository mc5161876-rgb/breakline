import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { spawn, eye, trace } from '../public/arena.js'
import { stepPlayer, roomDefaults } from '../public/duel.js'
import { headCenter } from '../public/pose.js'
import { viewPosition, interpolateBody } from '../public/jump.js'
import { emoteRecoveryTicks } from '../public/emotes.js'
import { walkBit } from '../public/gait.js'
import { throwUtility } from '../public/utility.js'
import { crouchBit, crouchEye, crouchScale, crouchTicks, eyeHeight } from '../public/stance.js'
import { maps } from '../public/maps.js'

const stance = (p, k = crouchBit, n = crouchTicks) => {
  for (let i = 0; i < n; i++) stepPlayer(p, k, roomDefaults)
  return p
}
const near = (a, b, delta = 1e-6) => assert(Math.abs(a - b) < delta, a + ' vs ' + b)
const source = () => ({ ...spawn(0), x: 0, z: 7.6, hp: 100, bloom: 0 })
const target = () => ({ ...spawn(1), x: 0, z: 2.4, hp: 100, bloom: 0 })

test('the sight, head and camera ease down together, reverse halfway and finish exactly', () => {
  const p = source()
  const original = headCenter(p)
  for (let i = 0; i < crouchTicks; i++) {
    const from = { ...p }
    stance(p, crouchBit, 1)
    const h = eyeHeight(p)
    assert(h < eyeHeight(from))
    near(headCenter(p).y - h, original.y - eye, 0.006)
    const middle = viewPosition(from, p, 0.5)
    const displayed = { ...p }
    interpolateBody(displayed, from, p, 0.5)
    near(eyeHeight(displayed), eyeHeight(middle))
    near(eyeHeight(displayed), (h + eyeHeight(from)) / 2)
    if (i === 5) {
      near(p.crouch, 0.5)
      const reversed = stance({ ...p }, 0, 1)
      near(reversed.crouch, from.crouch)
    }
  }
  near(eyeHeight(p), crouchEye)
  assert.equal(p.crouch, 1)
  stance(p, 0)
  assert.equal(p.crouch, 0)
  assert.deepEqual(headCenter(p), original)
})

test('the standing head ray passes over a low player, and both sights can hit the real head', () => {
  const p = source(),
    q = target()
  assert(trace(p, q).headshot)
  stance(q)
  assert(!trace(p, q).hit)
  const aim = (x, y, z) => {
    const v = [x - p.x, y - p.y - eyeHeight(p), z - p.z]
    return trace(
      p,
      q,
      v.map((n) => n / Math.hypot(...v)),
    )
  }
  const h = headCenter(q)
  assert(aim(h.x, h.y, h.z).headshot)
  for (const [y, leg] of [
    [0.28, true],
    [0.71, false],
  ]) {
    const hit = aim(q.x, y, q.z + 0.36)
    assert(hit.hit && !hit.headshot)
    assert.equal(hit.legshot, leg)
  }
  stance(p)
  assert(trace(p, q).headshot)
  stance(q, 0)
  const body = trace(p, q)
  assert(body.hit && !body.headshot && !body.legshot)
})

test('the lower walking pace does not stack with Walk and a jump releases the stance until landing', () => {
  const p = stance(source())
  const d = stance({ ...p }, 1 | crouchBit, 24)
  const e = stance({ ...p }, 1 | walkBit | crouchBit, 24)
  near(d.z, e.z)
  near(-d.vz, roomDefaults.speed * crouchScale, 0.00002)
  assert(d.walk && e.walk)
  stance(p, 16 | crouchBit, 1)
  assert(!p.on && p.crouch < 1)
  stance(p, crouchBit, crouchTicks)
  assert(!p.on && !p.crouch)
  stance(p, crouchBit, 48)
  assert(p.on && p.crouch === 1)
  stance(p, 0)
  assert(!p.walk)
})

test('a missed command cannot raise a crouched target, and a new spawn starts standing', () => {
  const game = new Game('spillway')
  game.connect(0)
  const player = game.players[0]
  let seq = 0
  const move = (k, more = {}) =>
    game.input(0, { type: 'move', seq: ++seq, epoch: game.epoch, k, pitch: 0, yaw: 0, ...more })
  const step = (n) => {
    for (let j = 0; j < n; j++) game.tick()
  }
  move(0, { crouch: 1, crouchTick: 99 })
  step(1)
  assert.equal(player.crouch, 0)
  move(crouchBit)
  step(crouchTicks + 6)
  assert.equal(player.crouch, 1)
  for (let j = 0; j < 20; j++) move(crouchBit)
  move(0)
  step(crouchTicks + 10)
  assert.equal(player.crouch, 0)
  move(crouchBit)
  step(crouchTicks)
  game.input(0, { type: 'practice', mode: 'still', epoch: game.epoch })
  assert.equal(game.players[0].crouch, 0)
})

test('a crouch ends a dance and a low throw originates at the lowered hand', () => {
  const p = source()
  stepPlayer(p, 0, roomDefaults, false, [], { emote: 'griddy' })
  assert.equal(p.emote, 'griddy')
  stance(p, crouchBit, emoteRecoveryTicks)
  assert(!p.emote && !p.crouch)
  stance(p)
  stepPlayer(p, crouchBit, roomDefaults, false, [], { emote: 'griddy' })
  assert.equal(p.crouch, 1)
  assert(!p.emote)
  const g = { players: [p], map: 'spillway', effects: [] }
  throwUtility(g, 0, 'flash')
  near(g.effects[0].y, p.y + crouchEye - 0.23)
})

test('standing collision clearance applies at all starts and the eye stays clear of geometry', () => {
  for (const id of Object.keys(maps))
    for (const seat of [0, 1]) {
      const p = { ...spawn(seat, id), bloom: 0 }
      const { x, y, z } = p
      for (let j = 0; j < crouchTicks; j++) {
        stance(p, crouchBit, 1)
        assert.deepEqual([p.x, p.y, p.z], [x, y, z], id)
        for (const d of [
          [1, 0, 0],
          [-1, 0, 0],
          [0, 0, 1],
          [0, 0, -1],
          [0, 1, 0],
          [0, -1, 0],
        ])
          assert(trace(p, null, d).distance > 0.08, id + ' ' + d)
      }
    }
})
