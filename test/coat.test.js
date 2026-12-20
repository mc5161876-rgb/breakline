import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { load } from './kit-model.js'

test('Santa’s coat remains closed on both hips after trimming the hands', async () => {
  const { geometry } = (await load('crew-santa')).getObjectByName('Crew')
  assert.ok(geometry.index.count / 3 <= 34400)
  const coat = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))
  const probe = new Raycaster()
  for (const side of [-1, 1]) {
    probe.ray.direction.set(-side, 0, 0)
    for (const height of [0.785, 0.795, 0.805]) {
      for (const depth of [-0.095, -0.08, -0.065]) {
        probe.ray.origin.set(side * 0.4, height, depth)
        const [first] = probe.intersectObject(coat)
        assert.ok(first && first.point.x * side > 0.27, 'missing trim on ' + side)
      }
    }
  }
})
