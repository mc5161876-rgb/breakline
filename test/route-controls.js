import assert from 'node:assert/strict'
import { move } from '../public/arena.js'

export function walkTo(p, x, z, height, boards) {
  for (let t = 0; t < 640; t++) {
    if (Math.hypot(p.x - x, p.z - z) < 0.065) {
      for (let j = 0; j < 12; j++) move(p, 0, undefined, boards)
      assert.equal(p.y, height, 'walking height at ' + [x, z])
      return
    }
    p.yaw = Math.atan2(p.x - x, p.z - z)
    move(p, 1, undefined, boards)
    assert.ok(p.on, 'lost footing at ' + [p.x, p.y, p.z])
  }
  assert.fail(p.map + ' blocked at ' + [p.x, p.y, p.z] + ' heading for ' + [x, z])
}

export function climb(p, l) {
  p.pitch = 0.67
  p.yaw = Math.atan2(-l.dx, -l.dz)
  for (let t = 0; t < 220 && p.y < l.top; t++) move(p, 1)
  assert.equal(p.y, l.top, l.name + ' stalled at ' + [p.x, p.y, p.z])
  assert(p.on && !p.climbing)
  p.pitch = 0
}
