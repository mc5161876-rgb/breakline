import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { roleModel } from '../public/role-models.js'
import { characterPoses } from '../public/wardrobe.js'
import { eyeFit } from '../public/crew-detail.js'
import { load } from './kit-model.js'

// The same underlying body may appear with a face covering or face paint.
// Check each distinct shell once, in the same coordinates as startPoint.
const shells = new Set(characterPoses.map(roleModel))
for (const id of shells) {
  if (['street', 'bomber', 'track', 'broadcast'].includes(id)) {
    assert.equal(eyeFit(id), undefined)
    continue
  }
  test(id + ' has paired eye details on the front surface of the head', async () => {
    const [left, right, y, z, radius, opening] = eyeFit(id)
    assert.ok(left > right && left - right > radius * 5 && opening <= radius)
    const { geometry } = (await load('crew-' + id)).getObjectByName('Crew')
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    for (const x of [left, right]) {
      const ray = new T.Raycaster(new T.Vector3(x / 1000, y / 1000, -0.6), new T.Vector3(0, 0, 1))
      const hit = ray.intersectObject(mesh)[0]
      assert.ok(hit && Math.abs(hit.point.z * 1000 - z) < 2, 'missing the face at ' + x + ', ' + y)
    }
  })
}
