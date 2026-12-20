import assert from 'node:assert/strict'
import test from 'node:test'
import { move, radius, spawn } from '../public/arena.js'
import { maps } from '../public/maps.js'
import { footing } from '../public/footing.js'
import { yard } from '../public/highline.js'
import { ridgeHeight } from '../public/ridgeline.js'
import { bridgeLevel, peaks, span } from '../public/ridgeline-routes.js'

const yardStart = (x, y, z) => ({ ...spawn(0, 'highline'), x, y, z })
const trail = (x, z) => ({ ...spawn(0, 'ridgeline'), x, y: ridgeHeight(x, z), z })

// Brake using normal acceleration at each corner. Never snap to a new
// floor. A staircase is only useful if it leads to an actual exit.
function walk(p, speed, route) {
  for (const [x, z, y, material] of route) {
    let arrived = false
    for (let tick = 0; tick < 1000; tick++) {
      if (Math.hypot(x - p.x, z - p.z) < 0.127) {
        for (let i = 0; i < 14; i++) move(p, 0, speed)
        if (y !== undefined) assert(Math.abs(p.y - y) < 1e-4, JSON.stringify([x, z, p.y, y]))
        if (material) assert.equal(footing(p.map, p), material)
        arrived = true
        break
      }
      p.yaw = Math.atan2(p.x - x, p.z - z)
      move(p, 1, speed)
    }
    assert.ok(arrived, p.map + ' blocked at ' + [p.x, p.y, p.z] + ' heading for ' + [x, y, z])
  }
}
const rotate = (s, route) => route.map(([x, z, ...rest]) => [x * s, z * s, ...rest])

test('Highline boxcars connect the ballast to the inside lane through offset sliding doors', () => {
  const route = [
    [-6.19, 3.47, 0],
    [-2.7, 3.47, yard.bed, 'metal'],
    [-2.7, 6.46, yard.bed],
    [0.51, 6.46, 0],
  ]
  for (const s of [-1, 1])
    for (const speed of [2.52, 5.6, 8]) {
      const p = yardStart(-6.19 * s, 0, 3.47 * s)
      walk(p, speed, rotate(s, route.slice(1)))
      walk(p, speed, rotate(s, route.slice(0, -1).reverse()))
    }
})

test('Highline signal bridge links both carriage roofs around the controls', () => {
  const { roof, bridge } = yard
  const route = [
    [-2.8, 1.38, bridge],
    [-1.44, 1.38, bridge],
    [-1.44, 0, bridge],
    [1.44, 0, bridge],
    [1.44, -1.38, bridge],
    [2.8, -1.38, bridge],
    [2.8, -6.64, roof, 'metal'],
  ]
  for (const s of [-1, 1])
    for (const speed of [2.52, 5.6, 8])
      walk(yardStart(-2.8 * s, roof, 7.44 * s), speed, rotate(s, route))
})

test('Highline side and hatch ladders give a safe turn toward the signal room', () => {
  const { roof, bridge } = yard
  for (const s of [-1, 1]) {
    for (const [x, z, top, route] of [
      [
        -4.35,
        7.41,
        roof,
        [
          [-2.8, 6.27, roof],
          [-2.8, 1.36, bridge],
        ],
      ],
      [
        9.59,
        1.18,
        bridge,
        [
          [8.18, -2.21, bridge],
          [8.18, 0, bridge],
          [5.93, 0, bridge],
        ],
      ],
    ]) {
      const l = maps.highline.ladders.find((l) => l.x === x * s && l.z === z * s)
      const p = yardStart(l.x - l.dx * 0.4, l.bottom, l.z - l.dz * 0.4)
      p.yaw = Math.atan2(-l.dx, -l.dz)
      p.pitch = 0.54
      for (let t = 0; t < 260 && p.y < top; t++) move(p, 1)
      p.pitch = 0
      for (let t = 0; t < 60; t++) move(p, 1)
      assert.equal(p.y, top)
      assert.ok(p.on)
      walk(p, 5.6, rotate(s, route))
    }
  }
})

test('The lower Ridgeline creek wall leaves clearance above every adjacent slope', () => {
  const boundary = maps.ridgeline.boxes.filter((b) => b.material === 'boundary')
  assert.equal(boundary.length, 4)
  for (const b of boundary) {
    const side = b.d > b.w
    const at = (c, width) => c - Math.sign(c) * (width / 2 + radius)
    const span = Math.max(b.w, b.d)
    for (let u = -span / 2; u <= span / 2; u += 0.1) {
      const h = side ? ridgeHeight(at(b.x, b.w), u) : ridgeHeight(u, at(b.z, b.d))
      assert.ok(b.h - h >= 2.7, 'low boundary at ' + [b.x, b.z, u])
    }
  }
})

test('Ridgeline keeps the saddle floor below a hanging bridge that can be crossed in both directions', () => {
  const { z } = span
  for (const speed of [2.52, 5.6, 8]) {
    const p = trail(-16.4, -16)
    const route = [
      [-16.4, z, peaks.summit],
      [(span.west + span.east) / 2, z, bridgeLevel(0.5 / span.count + 0.5), 'wood'],
      [15.65, z, peaks.summit],
      [15.65, 5.93, 5.6, 'gravel'],
    ]
    walk(p, speed, route)
    walk(p, speed, route.slice(0, -1).reverse())
    walk(trail(0, 2.42), speed, [[0, -2.43, 0, 'gravel']])
  }
})

test('The west summit stairs and both lodge staircases open into furnished rooms', () => {
  for (const speed of [2.52, 5.6, 8]) {
    walk(trail(-17.65, -5.25), speed, [
      [-17.65, 2.22, peaks.watch, 'wood'],
      [-15.06, 2.22, peaks.watch],
    ])
    for (const s of [-1, 1]) {
      const route = [
        [-8.22, 16.03, peaks.loft, 'wood'],
        [-6.44, 16.03, peaks.loft],
        [-6.44, 18.14, peaks.loft],
        [-4.96, 18.14, peaks.loft],
      ]
      walk(trail(-8.22 * s, 22.65 * s), speed, rotate(s, route))
      walk(
        trail(-0.12 * s, 22.66 * s),
        speed,
        rotate(s, [
          [-0.12, 20.3, 0.042, 'wood'],
          [-5.58, 20.3, 0.042],
          [-5.58, 14.5, 0, 'gravel'],
        ]),
      )
    }
  }
})
