import test from 'node:test'
import assert from 'node:assert/strict'
import { roundEndSound } from '../public/death-sound.js'

const player = { hp: 100, x: 0, y: 0, z: 12, on: true, yaw: 0 }
const other = { ...player, x: 2 }
const live = { phase: 'live', players: [player, other], epoch: 1, map: 'mercato' }
const result = {
  ...live,
  phase: 'result',
  winner: 0,
  players: [player, { ...other, hp: 0 }],
}
function cues(me, next = result, previous = live) {
  const events = []
  const sound = {
    now: () => 20,
    cancelInspect() {},
    play(name, options, when) {
      events.push({ name, ...options, when })
    },
  }
  roundEndSound(sound, next, previous, me, next.map)
  return events
}

test('the fall and local floor meet at 680 ms, before the quieter result cue', () => {
  const [body, floor, score] = cues(1, { ...result, phase: 'match' })
  assert.equal(body.name, 'fall')
  assert.ok(Math.abs(body.when + 0.42 / body.rate - 20.68) < 1e-6)
  assert.equal(floor.name, 'land')
  assert.equal(floor.material, 'tile')
  assert.ok(Math.abs(floor.when - 20.68) < 0.01)
  assert.equal(score.name, 'loss')
  assert.ok(score.when > 21 && score.gain < 1)
  const [remote, contact, win] = cues(0)
  assert.ok(remote.pan > 0 && remote.gain < body.gain)
  assert.equal(contact.pan, remote.pan)
  assert.equal(win.name, 'win')
  const distant = { ...result, players: [player, { ...other, z: -12, hp: 0 }] }
  assert.deepEqual(cues(0, distant).map((e) => e.name), ['win'])
})

test('rejoins, repeated snapshots and timeouts cannot trigger fresh death sounds', () => {
  assert.deepEqual(cues(1, result, null), [])
  assert.deepEqual(cues(1, result, result), [])
  assert.deepEqual(cues(1, result, { ...live, epoch: 0 }), [])
  assert.deepEqual(cues(1, result, { ...live, phase: 'paused' }), [])
  const timeout = { ...result, players: [player, other] }
  assert.deepEqual(cues(0, timeout).map((e) => e.name), ['win'])
  assert.deepEqual(cues(0, { ...timeout, winner: -1 }), [])
  const draw = { ...result, winner: -1, players: [{ ...player, hp: 0 }, result.players[1]] }
  assert.deepEqual(cues(0, draw).map((e) => e.name), ['fall', 'land'])
})

test('airborne eliminations use the support under the player for the floor recording', () => {
  const airborne = { ...other, hp: 0, x: -5.2, z: 6.35, y: 1.56, on: false, clearance: 0.5 }
  const aboveCrate = { ...result, map: 'spillway', players: [player, airborne] }
  const [, floor] = cues(1, aboveCrate, { ...live, map: 'spillway' })
  assert.equal(floor.material, 'metal')
  assert.equal(floor.support, 'plate')
})
