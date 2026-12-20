import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { GodDuel } from '../god-bot.js'
import { Hunt } from '../hunt.js'
import { viewsFor } from '../public/views.js'
import { eye, move } from '../public/arena.js'
import { maps } from '../public/maps.js'

const select = (g, stop, look = {}, seat = 0) =>
  g.input(seat, {
    type: 'practice',
    epoch: g.epoch,
    mode: 'still',
    start: { map: g.map, stop, ...look },
  })

for (const map of Object.keys(maps)) {
  test(map + ' · each numbered view starts on solid footing with a playable exit', () => {
    const g = new Game(map)
    g.connect(0)
    for (const [i, v] of viewsFor(map).entries()) {
      const next = g.epoch + 1
      select(g, i + 1)
      const p = g.players[0]
      assert.equal(g.epoch, next)
      assert.equal(g.practice.stop, i + 1)
      assert.deepEqual([p.x, p.y, p.z, p.yaw], [v.x, v.y - eye, v.z, v.yaw])
      const target = g.practice.target
      assert(p.pitch <= v.pitch && p.pitch >= -1.5)
      const targetPitch = Math.atan2(
        target.y + 1.15 - v.y,
        Math.hypot(target.x - v.x, target.z - v.z),
      )
      assert(Math.abs(p.pitch - Math.min(v.pitch, targetPitch)) < 1e-5)
      assert(
        Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z) > 1,
        v.name + ' intersects the practice target',
      )
      for (let k = 0; k < 30; k++) move(p, 0, g.config.speed, g.boards)
      assert(p.on && Math.abs(p.y + eye - v.y) < 0.026, v.name + ' should stand still')
      assert(
        [1, 2, 4, 8].some((k) => {
          const trial = { ...p }
          for (let n = 0; n < 20; n++) move(trial, k, g.config.speed, g.boards)
          return Math.hypot(p.x - trial.x, p.z - trial.z) > 1
        }),
        v.name + ' is boxed in',
      )
    }
  })
}

test('tour drills accept authored positions only, keep aim and reset broken panes and queued movement', () => {
  const g = new Game('oilrig')
  g.connect(0)
  const first = g.epoch
  for (const invalid of [0, viewsFor('oilrig').length + 1, 5.5, -1, '5', null, {}, [1], 1e40])
    select(g, invalid)
  select(g, 5, { map: 'flare' })
  assert.equal(g.practice, null)
  assert.equal(g.epoch, first)
  select(g, 5, { yaw: 0.72, pitch: -0.19, x: 700, y: 850, z: 900 })
  const v = viewsFor('oilrig')[4]
  let p = g.players[0]
  assert.deepEqual([p.x, p.y, p.z, p.yaw, p.pitch], [v.x, v.y - eye, v.z, 0.72, -0.19])
  g.input(0, { type: 'practice', epoch: g.epoch, mode: 'moving' })
  assert.equal(g.players[0], p)
  assert.equal(g.practice.stop, 5)
  g.practice.hits = 7
  g.boards.fill(0)
  const epoch = g.epoch
  g.input(0, { type: 'move', seq: 1, k: 1, epoch, pitch: 0, yaw: 0 })
  assert.equal(g.queues[0].length, 1)
  select(g, 5, { yaw: 'bad', pitch: 85 })
  assert.equal(g.epoch, epoch + 1)
  assert.equal(g.queues[0].length, 0)
  assert.equal(g.practice.hits, 0)
  assert(g.boards.every(Boolean))
  p = g.players[0]
  assert.equal(p.yaw, v.yaw)
  assert.equal(p.pitch, 1.5)
  g.input(0, { type: 'practice', epoch, mode: 'still', start: { map: g.map, stop: 1 } })
  assert.equal(g.players[0], p)
  g.input(0, { type: 'map', epoch: g.epoch, map: 'vault' })
  assert.equal(g.map, 'vault')
  assert.equal(g.practice.stop, undefined)
})

test('practice stops never change a match, challenge, drill or guest spawn', () => {
  for (const g of [
    new Game('flare', 1, 'flag'),
    new Game('flare', 1, 'infected'),
    new Game('flare', 2),
    new GodDuel('flare'),
    new Hunt('flare', 'hunt', 'normal'),
  ]) {
    g.connect(0)
    const p = g.players[0]
    select(g, 3)
    assert.equal(g.players[0], p)
    assert(!g.practice)
  }
  const g = new Game('flare')
  g.connect(0)
  const start = g.players[0].y
  select(g, 6)
  assert.equal(g.players[0].y, 14)
  g.connect(1)
  assert.equal(g.phase, 'ready')
  assert.equal(g.players[0].y, start)
  assert(!g.practice)
  for (const seat of [0, 1]) {
    const p = g.players[seat]
    select(g, 6, {}, seat)
    assert.equal(g.players[seat], p)
  }
  g.leave(0)
  select(g, 6, {}, 1)
  assert(!g.practice)
})
