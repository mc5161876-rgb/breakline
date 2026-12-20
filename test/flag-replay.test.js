import assert from 'node:assert/strict'
import test from 'node:test'
import { flagCameras, flagChanges, flagReadout, respawnText } from '../public/flag-replay.js'
import { damageTicks, recordFalls } from '../public/final-play.js'
import { replayZoom } from '../public/replay-focus.js'
import { flagHome } from '../public/flag-home.js'

const seat = (x, z, yaw = 0, hp = 100) => ({
  x,
  z,
  y: 16.8,
  yaw,
  hp,
  pitch: 0,
  life: 0,
  armor: 0,
  seat: 0,
})
const sample = (tick, carrier, players, returnTicks = 0) => ({
  players,
  flag: { carrier, returnTicks },
  tick,
})
test('flag replay opens on the runner and picks an opponent who saw them, even across a respawn', () => {
  const runner = seat(0, 0.4),
    peer = seat(-0.2, 1.2),
    rival = seat(0, 1.5, Math.PI),
    sees = seat(0, 4)
  const players = [peer, sees, runner, rival]
  const moments = [
    sample(0, 2, players),
    sample(12, 2, players),
    sample(28, 2, players),
    sample(50, 2, [peer, { ...sees, hp: 0 }, runner, rival]),
    sample(219, 2, [peer, { ...rival, life: 1 }, runner, rival]),
  ]
  assert.deepEqual(flagCameras(moments, 'flare', 0), [1, 2])
  assert.equal(flagCameras(moments, 'flare', 1), undefined)
  assert.equal(flagCameras([sample(0, null, players)], 'flare', 0), undefined)
  assert.equal(flagCameras([], 'flare', 1), undefined)
  assert.deepEqual(flagCameras([sample(5, 1, [{ ...peer, hp: 0 }, sees])], 'flare', 1), [0, 1])
})
test('flag chapters mark steals, returns and drops but ignore the return countdown', () => {
  const frames = [
    sample(0, 1),
    sample(20, null, null, 480),
    sample(25, null, null, 475),
    sample(26, 2),
    sample(30, 2),
    sample(42, 3),
    sample(50, null, null, 480),
    sample(530, null),
  ]
  assert.deepEqual(flagChanges(frames, 10), [10, 16, 32, 40, 520])
  assert.deepEqual(flagChanges(frames, 43), [7, 487])
})
test('flag readouts use the edge of the pad and keep first and third person callouts anonymous', () => {
  const home = flagHome(3)
  const players = [null, null, null, { ...home, z: home.z + home.radius + 7.1, name: 'Private' }]
  const f = { carrier: 3 }
  assert.equal(flagReadout(f, players, 3, false), 'Carrying · 8 m to B')
  assert.equal(flagReadout(f, players, 0, false), 'Bravo carries · 8 m to B')
  assert.equal(flagReadout(f, players, 3, true), 'Bravo scores · Pad B')
  assert.equal(flagReadout({ returnTicks: 10, carrier: null }, players, 2, false), 'Dropped flag')
  assert.equal(flagReadout({ returnTicks: 0, carrier: null }, players, 2, false), 'Tower flag')
  assert.equal(respawnText({ respawnTicks: 130 }, 4), 'Respawn in 2.1 s')
})
test('new lives do not inherit damage markers, fallen poses or scope zoom', () => {
  const down = { ...seat(0, 1, 0, 0), scoped: true, armor: 40 }
  const born = { ...seat(9, -16), life: 1, scoped: false }
  const frames = [down, born, { ...born, hp: 40 }].map((p, i) => ({
    players: [p],
    tick: 60 + 2 * i,
    appearance: [{ style: 'Ballista' }],
  }))
  assert.deepEqual(damageTicks(frames, 60, [0]), [4])
  assert.equal(replayZoom(frames, 0, 60, 0), 1)
  assert.equal(replayZoom(frames, 1, 62, 0), 1)
  const falls = recordFalls(
    { players: [born, down] },
    { falls: [{}, { at: 0 }], players: [down, born] },
    144,
  )
  assert.equal(falls[0], null)
  assert.equal(falls[1].at, 144)
})
