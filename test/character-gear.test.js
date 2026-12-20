import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { load } from './kit-model.js'
import { highHat, tones, withRole } from '../public/wardrobe.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { elfGear } = await import('../public/woodland.js')
const { everydayGear } = await import('../public/everyday-gear.js')
const { bind } = await import('../public/street-tailor.js')
hooks.deregister()

for (const [rig, sex] of ['Male', 'Female'].entries()) {
  for (const role of ['Elf', 'Farmer', 'Executive']) {
    test(sex + ' ' + role + ' equipment fits the rig and shares geometry across dyes', async () => {
      const body = await load(rig ? 'flint' : 'rival')
      const kit = withRole({}, role, sex)
      const dress = role === 'Elf' ? elfGear : everydayGear
      const attachments = dress(body, kit)
      const required = role === 'Executive' ? ['Torso', 'RightForeArm'] : ['Torso']
      assert.deepEqual(
        attachments.map(([joint]) => joint.name),
        required,
      )
      assert.ok(
        attachments.reduce((total, [, mesh]) => total + mesh.geometry.index.count / 3, 0) < 20000,
      )
      for (const [joint, piece] of attachments) {
        assert.equal(joint, body.getObjectByName(joint.name))
        assert.ok(piece.castShadow && piece.receiveShadow)
        if (joint.name === 'Torso')
          assert.equal(piece.skeleton, body.getObjectByName('Gloves').skeleton)
        const { geometry } = piece
        const { position, normal, dye } = geometry.attributes
        assert.ok(geometry.index.array.every((n) => n < position.count))
        assert.equal(position.count, normal.count)
        assert.equal(position.count, dye.count)
        assert.ok(position.array.every(Number.isFinite))
        assert.ok(normal.array.every(Number.isFinite))
        assert.ok(dye.array.every((id) => id < 20))
        geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox
        const [x, y, z] = bind(!!rig)[joint.name].map((mm) => mm * 0.001)
        assert.ok(min.x + x > -0.4 && max.x + x < 0.4)
        assert.ok(min.z + z > -0.35 && max.z + z < 0.32)
        assert.ok(min.y + y > 0.9 && max.y + y < (highHat(kit) ? 1.94 : 1.84))
        if (role === 'Executive' && joint.name === 'Torso') {
          assert.ok(min.y + y > 1.33 && max.y + y < 1.4, 'only the lapel pin above the waist')
          assert.ok(max.x - min.x < 0.025, 'pin stays inside the lapel')
        }
      }
      const [[, piece]] = attachments
      const variants = new Set()
      for (const skin of Object.keys(tones)) {
        const [[, copy]] = dress(body, { ...kit, skin })
        assert.notEqual(copy, piece)
        assert.equal(copy.geometry, piece.geometry)
        variants.add(copy.material)
      }
      // The male elf's new ears inherit complexion. The remaining
      // accessories use fabric and metal and share a single material.
      assert.equal(variants.size, role === 'Elf' && !rig ? Object.keys(tones).length : 1)
      const [[, other]] = dress(body, { ...kit, suit: 'Abyss' })
      assert.equal(other.geometry, piece.geometry)
      assert.notEqual(other.material, piece.material)
      assert.equal(dress(body, kit)[0][1].material, piece.material)
    })
  }
}
