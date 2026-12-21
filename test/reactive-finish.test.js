import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { animatedFinishes, paintable } from '../public/wardrobe.js'
import { load } from './kit-model.js'

const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(id === './three.js' ? 'three' : id, ctx)
  },
})
const { paintGun, animateFinish } = await import('../public/gun-finish.js')
const { supportModel } = await import('../public/support-models.js')
const { spasModel } = await import('../public/spas-model.js')
const { goldPistol } = await import('../public/deagle.js')
const { tempestFactory } = await import('../public/tempest.js')
hooks.deregister()

function uniforms(mesh) {
  const shader = {
    uniforms: {},
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <lights_physical_fragment>',
  }
  mesh.material.onBeforeCompile(shader)
  assert.match(shader.vertexShader, /finishPoint=position/)
  assert.match(shader.fragmentShader, /totalEmissiveRadiance\+=glowFX/)
  return shader.uniforms.timeFX.value
}

test('each weapon keeps independent pulses, reuses trim and restores the factory materials', async () => {
  const [props, ...extra] = await Promise.all(['props', 'cove', 'swift', 'surge'].map(load))
  props.add(
    spasModel(),
    supportModel('Lever'),
    supportModel('Belt'),
    ...extra,
    goldPistol(null),
    tempestFactory(null)(),
  )
  const ids = new Set([...paintable, 'Deagle', 'Tempest'])
  assert.equal(ids.size, 12)
  for (const id of ids) {
    const root = props.getObjectByName(id)
    const original = new Map()
    root.traverse((o) => {
      if (o.isMesh) original.set(o, o.material)
    })
    for (const name of animatedFinishes) {
      paintGun(root, name)
      for (const [part, base] of original) {
        if (['Lever_Mag', 'Belt_Feed'].includes(part.name)) assert.equal(part.material, base)
      }
      animateFinish(root, 2300, 0.75, 0.5, 0.2)
      const trim = root.getObjectByName('FinishTrim')
      assert.ok(trim?.children.length, id)
      const mesh = [...original.keys()].find((m) => m.material.userData.paint === name)
      assert.ok(mesh, id + ' ' + name)
      const material = mesh.material
      const clock = uniforms(mesh)
      assert.deepEqual(clock.toArray(), [2300 * 0.001, 0.75, 1, 0.2])
      const copy = root.clone()
      paintGun(copy, name)
      animateFinish(copy, 3000, 0, 1, 0)
      assert.deepEqual(uniforms(copy.getObjectByName(mesh.name)).toArray(), [3, 0, 0, 0])
      assert.equal(clock.y, 0.75)
      paintGun(copy)
      assert.equal(copy.getObjectByName('FinishTrim'), undefined)
      paintGun(root)
      for (const [part, base] of original) assert.equal(part.material, base)
      paintGun(root, name)
      animateFinish(root, 4000)
      assert.equal(root.getObjectByName('FinishTrim'), trim)
      assert.equal(mesh.material, material)
      assert.deepEqual(clock.toArray(), [4, 0, 0, 0])
    }
  }
})
