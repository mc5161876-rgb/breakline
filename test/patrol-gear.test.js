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
const { roleGear } = await import('../public/role-gear.js')
hooks.deregister()

for (const [model, sex, eyeHeight] of [
  ['rival', 'Male', 1.646],
  ['flint', 'Female', 1.666],
]) {
  test(sex + ' patrol gear fits one draw and keeps the face clear across dyes', async () => {
    const body = await load(model)
    const kit = withRole({}, 'Infantry', sex)
    const gear = roleGear(body, kit)
    assert.equal(gear.length, 1)
    const [[joint, item]] = gear
    assert.equal(joint, body.getObjectByName('Torso'))
    assert.equal(item.skeleton, body.getObjectByName('Gloves').skeleton)
    const { geometry } = item
    const { position, normal, dye } = geometry.attributes
    assert.ok(geometry.index.count / 3 < 5000)
    assert.ok(geometry.index.array.every((i) => i < position.count))
    assert.equal(dye.count, position.count)
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
    let glass = 0
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) + 0.916
      if (dye.getX(i) === 10) glass++
      assert.ok(y > 1.2 && y < 1.8)
      assert.ok(y < 1.513 || y > eyeHeight + 0.012, 'face or eye obstructed')
      assert.ok(Math.abs(position.getX(i)) < 0.165 && Math.abs(position.getZ(i)) < 0.275)
    }
    assert.ok(glass > 0)
    const [[, copy]] = roleGear(body, { ...kit, skin: 'Umber' })
    const [[, other]] = roleGear(body, { ...kit, suit: 'Marine' })
    assert.notEqual(copy, item)
    assert.equal(copy.material, item.material)
    assert.equal(other.geometry, geometry)
    assert.notEqual(other.material, item.material)
  })
}
