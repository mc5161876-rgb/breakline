import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { Vector3 } from 'three'
import { characterPoses } from '../public/wardrobe.js'
import { roleModel } from '../public/role-models.js'
import { load } from './kit-model.js'

// A model can have the right bone names but a different bind pose. Swapping
// that mesh onto the existing player would leave it behind when they move.
test('every Locker body fits its skeleton, shoe soles and both shared glove cuffs', async () => {
  const files = (await readdir(new URL('../public/', import.meta.url))).filter((f) =>
    /^crew-.*\.glb$/.test(f),
  )
  const models = new Map()
  for (const kit of characterPoses) {
    const name = roleModel(kit)
    assert(name, kit.role)
    if (models.has(name)) assert.equal(models.get(name), kit.sex)
    models.set(name, kit.sex)
  }
  assert.deepEqual(files.sort(), [...models.keys()].map((name) => 'crew-' + name + '.glb').sort())
  const rigs = await Promise.all(['rival', 'flint'].map(load))
  const wrist = [new Vector3(-0.017, 1.345, -0.573), new Vector3(0.199, 1.312, -0.323)]
  const point = new Vector3()
  for (const [name, sex] of models) {
    const body = (await load('crew-' + name)).getObjectByName('Crew')
    const target = rigs[sex === 'Male' ? 0 : 1].getObjectByName('Gloves').skeleton
    const { geometry, skeleton } = body
    const { position, skinIndex, skinWeight, _pattern } = geometry.attributes
    assert.equal(position.count, _pattern.count)
    assert.equal(_pattern.normalized, true)
    assert.equal(skeleton.bones.length, target.bones.length)
    for (const [index, bone] of target.bones.entries()) {
      assert.equal(skeleton.bones[index].name, bone.name, name)
      const a = skeleton.boneInverses[index].elements
      const b = target.boneInverses[index].elements
      assert(
        a.every((x, i) => Math.abs(x - b[i]) < 0.00001),
        name + ' misaligned ' + bone.name,
      )
    }
    const axis = [9, 11].map((joint, i) =>
      wrist[i].clone().sub(target.bones[joint].getWorldPosition(new Vector3())).normalize(),
    )
    const reach = [-Infinity, -Infinity]
    const feet = [Infinity, Infinity]
    for (let i = 0; i < position.count; i++) {
      let greatest = -1,
        bone = -1,
        total = 0
      for (let j = 0; j < 4; j++) {
        const weight = skinWeight.getComponent(i, j)
        if (weight > greatest) {
          greatest = weight
          bone = skinIndex.getComponent(i, j)
        }
        total += weight
      }
      if (Math.abs(total - 1) > 0.0001 || !Number.isFinite(total))
        assert.fail(name + ' invalid skin weights')
      point.fromBufferAttribute(position, i)
      if (bone === 3 || bone === 6) {
        const k = bone === 3 ? 0 : 1
        feet[k] = Math.min(feet[k], point.y)
      }
      if (bone === 9 || bone === 11) {
        const k = bone === 9 ? 0 : 1
        reach[k] = Math.max(reach[k], point.sub(wrist[k]).dot(axis[k]))
      }
    }
    for (const value of reach)
      assert(value > -0.064 && value < 0.008, name + ' exposed a hand or lost its sleeve ' + value)
    for (const value of feet)
      assert(
        Math.abs(value - (name === 'track' ? 0.047 : 0)) < 0.002,
        name + ' shoe height ' + value,
      )
  }
})
