import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { eye, move, trace } from '../public/arena.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'
import { fov, viewsFor } from '../public/views.js'

const field = Math.tan((fov * Math.PI) / 360)

function ray(p, point) {
  const d = [point.x - p.x, point.y - p.y - eye, point.z - p.z]
  const length = Math.hypot(...d)
  return d.map((c) => c / length)
}

// A tall 9:20 phone includes the same vertical range as desktop.
function inFrame(p, [x, y, z]) {
  const across = x * Math.cos(p.yaw) - z * Math.sin(p.yaw)
  const along = -x * Math.sin(p.yaw) - z * Math.cos(p.yaw)
  const above = y * Math.cos(p.pitch) - along * Math.sin(p.pitch)
  const depth = y * Math.sin(p.pitch) + along * Math.cos(p.pitch)
  return Math.abs(across) < (9 / 20) * field * depth && Math.abs(above) < field * depth
}

function check(g, name) {
  const p = g.players[0]
  const q = g.practice.target
  const feet = { ...q, vx: 0, vy: 0, vz: 0 }
  move(feet, 0, g.config.speed, g.boards)
  assert(feet.on && Math.abs(feet.y - q.y) < 0.001, name + ' needs room to stand')
  const head = ray(p, headCenter(q))
  const chest = ray(p, { ...q, y: q.y + 1.17 })
  assert(inFrame(p, head) && inFrame(p, chest), name + ' lost the target')
  assert(trace(p, q, head, g.boards).headshot, name + ' blocks the head')
  assert(trace(p, q, chest, g.boards).hit, name + ' blocks the chest')
}

function fire(g, yaw, pitch) {
  g.input(0, { type: 'move', seq: g.players[0].seq + 1, epoch: g.epoch, yaw, pitch, fire: true })
  g.tick()
}

for (const map of Object.keys(maps)) {
  test(map + ' · still and moving targets are supported, in frame and hittable', () => {
    const g = new Game(map)
    g.connect(0)
    g.random = () => 0.5
    for (const [i, view] of viewsFor(map).entries()) {
      const stop = i + 1
      const start = { map, stop }
      g.input(0, { type: 'practice', epoch: g.epoch, mode: 'still', start })
      const { name } = view
      const p = g.players[0]
      if (map === 'spillway' && (stop === 5 || stop === 6)) {
        fire(g, p.yaw, p.pitch)
        assert(maps[map].boards[p.impact.board].glass)
        assert.equal(g.boards.filter((hp) => !hp).length, 6)
        assert.equal(g.practice.target.hp, 100)
        for (let t = 0; t < 18; t++) g.tick()
      }
      check(g, name)
      const target = g.practice.target
      const [x, y, z] = ray(p, headCenter(target))
      const { yaw, pitch } = p
      fire(g, Math.atan2(-x, -z), Math.asin(y))
      assert.equal(g.practice.hits, 1, name)
      assert(p.impact.headshot, name)
      for (let t = 0; t < 60; t++) g.tick()
      const q = g.practice.target
      assert.equal(q.hp, 100)
      assert.deepEqual([q.x, q.y, q.z], [target.x, target.y, target.z])
      Object.assign(p, { yaw, pitch })
      g.input(0, { type: 'practice', epoch: g.epoch, mode: 'moving' })
      let excursion = 0
      // One complete 1.65 rad/s cycle at 60 Hz.
      for (let t = 0; t < 229; t++) {
        g.stepPractice()
        check(g, name)
        const moving = g.practice.target
        excursion = Math.max(excursion, Math.hypot(moving.x - q.x, moving.z - q.z))
      }
      assert(excursion > 0.25, name + ' target stayed still')
      const direction = ray(p, headCenter(g.practice.target))
      fire(g, Math.atan2(-direction[0], -direction[2]), Math.asin(direction[1]))
      assert.equal(g.practice.hits, 2, name)
      assert.equal(g.practice.lastHit.zone, 'head', name)
    }
  })
}
