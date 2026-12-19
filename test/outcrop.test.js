import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute, Mesh, DoubleSide, Raycaster, Vector3 } from 'three'
import { maps } from '../public/maps.js'
import { hitRock, outcrop, rockSupport } from '../public/outcrop.js'
import { eye, trace, ground } from '../public/arena.js'
import { floorBelow } from '../public/utility.js'

const rocks = maps.ridgeline.boxes.filter((b) => b.material === 'rock')

test('Ridgeline collision matches the visible rock faces and slanted crowns', () => {
  for (const b of rocks) {
    const { points, indices } = outcrop(b)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(points, 3))
    geo.setIndex(indices)
    const mesh = new Mesh(geo)
    mesh.material.side = DoubleSide
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4
      const origin = new Vector3(b.x + 5 * Math.cos(a), b.h - 1 + i * 0.29, b.z + 5 * Math.sin(a))
      const dir = new Vector3(b.x, b.h - 0.85, b.z).sub(origin).normalize()
      const hit = new Raycaster(origin, dir).intersectObject(mesh)[0]
      const result = hitRock(b, origin.toArray(), dir.toArray())
      assert.ok(hit && Math.abs(hit.distance - result) < 0.00008)
    }
    const support = rockSupport(b, b.x, b.z)
    assert.ok(support > b.h - 0.16 && support <= b.h)
    assert.ok(Math.abs(floorBelow('ridgeline', b.x, b.h + 1, b.z) - support) < 1e-6)
    mesh.material.dispose()
    geo.dispose()
  }
})

test('empty corners of a bounding box allow shots and grenade landings', () => {
  const b = rocks.find((b) => b.x === 7.1)
  const x = b.x + 0.46 * b.w,
    z = b.z + 0.46 * b.d
  assert.equal(rockSupport(b, x, z), -Infinity)
  assert.ok(Math.abs(floorBelow('ridgeline', x, 5, z) - ground(x, z, 0, 'ridgeline')) < 1e-6)
  const origin = { map: 'ridgeline', x: b.x - 3, y: 0, z: b.z }
  const hit = trace(origin, null, [1, 0, 0])
  assert.ok(hit.distance > 3 - b.w / 2 && hit.distance < 3)
  assert.ok(Math.abs(hit.distance - hitRock(b, [origin.x, eye, origin.z], [1, 0, 0])) < 1e-7)
})
