import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { load } from './kit-model.js'
import { withRole } from '../public/wardrobe.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { forestGear } = await import('../public/forest-kit.js')
const { swimGear } = await import('../public/starting-block.js')
const { bind } = await import('../public/street-tailor.js')
hooks.deregister()

for (const sex of ['Male', 'Female']) {
  for (const [role, dress] of [
    ['Tracker', forestGear],
    ['Swimmer', swimGear],
  ]) {
    test(sex + ' ' + role + ' keeps the same accessory fit across dyes', async () => {
      const female = sex === 'Female'
      const body = await load(female ? 'flint' : 'rival')
      const kit = withRole({}, role, sex)
      const pieces = dress(body, kit)
      const variant = dress(body, { ...kit, suit: 'Glacier', skin: 'Umber' })
      assert.equal(pieces.length, role === 'Swimmer' ? 1 : female ? 8 : 6)
      for (const [index, [joint, mesh]] of pieces.entries()) {
        assert.equal(joint, variant[index][0])
        assert.equal(mesh.geometry, variant[index][1].geometry)
        assert.notEqual(mesh.material, variant[index][1].material)
        const { geometry } = mesh
        assert.ok(geometry.attributes.position.array.every(Number.isFinite))
        assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
        assert.ok(geometry.index.array.every((i) => i < geometry.attributes.position.count))
        if (joint.name !== 'Torso') continue
        assert.equal(mesh.skeleton, body.getObjectByName('Gloves').skeleton)
        geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox
        const height = bind(female).Torso[1] * 0.001
        if (role === 'Swimmer') {
          assert.ok(
            min.y + height > 1.57 && max.y + height < 1.8,
            'goggles and cap belong on the head',
          )
        } else {
          assert.ok(min.y + height > 0.94 && max.y + height < 1.84, 'quiver stays above the hips')
        }
      }
    })
  }
}
