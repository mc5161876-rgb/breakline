import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { headCenter, torsoPose } from '../public/pose.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { champion } = await import('../public/champion.js')
hooks.deregister()

// Load Flint's real rig, skipping image decoding in the headless Node runtime.
async function loadFlint() {
  const loader = new GLTFLoader().register(() => ({
    name: 'TextureStub',
    loadTexture: () => Promise.resolve(new T.Texture()),
  }))
  const bytes = await readFile(new URL('../public/flint.glb', import.meta.url))
  return (
    await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
  ).scene
}

test('the champion is opt-in and keeps Flint’s rig, shared resources and attached gear intact', async () => {
  const ordinary = await loadFlint()
  const bot = clone(ordinary)
  const outfit = bot.getObjectByName('Flint')
  const { geometry, material, skeleton } = outfit
  const hand = bot.getObjectByName('RightForeArm')
  const prop = new T.Mesh(new T.BoxGeometry(), material)
  hand.add(prop)
  const glove = bot.getObjectByName('Gloves').material
  const joints = skeleton.bones.map((b) => b.matrix.clone())
  champion(bot)
  const costume = bot.getObjectByName('Champion')
  const finish = outfit.material
  champion(bot)
  assert.equal(bot.getObjectsByProperty('name', 'Champion').length, 1)
  assert.equal(costume.parent, bot.getObjectByName('Torso'))
  assert.equal(outfit.material, finish)
  assert.notEqual(finish, material)
  assert.equal(finish.normalMap, material.normalMap)
  assert.equal(ordinary.getObjectByName('Champion'), undefined)
  assert.equal(ordinary.getObjectByName('Flint').material, material)
  assert.equal(material.name, 'Flint | Outfit')
  assert.equal(prop.material, material)
  assert.equal(prop.parent, hand)
  assert.equal(bot.getObjectByName('Gloves').material, glove)
  for (let i = 0; i < 4; i++) {
    champion(bot, false)
    assert.equal(outfit.material, material, 'a player preview must restore the original appearance')
    assert.equal(costume.visible, false)
    champion(bot)
    assert.equal(outfit.material, finish)
    assert.equal(costume.visible, true)
    assert.equal(bot.getObjectsByProperty('name', 'Champion').length, 1)
  }
  assert.equal(outfit.geometry, geometry)
  assert.equal(outfit.skeleton, skeleton)
  bot.updateMatrixWorld(true)
  assert.deepEqual(
    skeleton.bones.map((b) => b.matrix),
    joints,
  )
})

test('champion visor follows the head through movement and tilt', async () => {
  const bot = await loadFlint()
  champion(bot)
  const costume = bot.getObjectByName('Champion')
  assert.equal(costume.children.length, 2)
  for (const mesh of costume.children) {
    const { position, normal, color } = mesh.geometry.attributes
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(normal.array.every(Number.isFinite))
    assert.ok(position.count === normal.count && position.count === color.count)
    for (let i = 0; i < normal.count; i++)
      assert.ok(new T.Vector3().fromBufferAttribute(normal, i).length() > 0.99)
  }
  const bounds = new T.Box3().setFromObject(costume, true)
  assert.ok(bounds.max.y < 1.84 && bounds.min.y > 1.3)
  assert.ok(bounds.min.x > -0.3 && bounds.max.x < 0.3)
  const lens = costume.getObjectByName('Sun visor')
  const torso = bot.getObjectByName('Torso')
  const pelvis = bot.getObjectByName('Pelvis')
  for (const p of [
    {},
    { vx: 5.6, pitch: 0.43, yaw: 1.8 },
    { reloadProgress: 0.5, pitch: -0.3, yaw: -2.6 },
  ]) {
    const pose = { x: 0, y: 0, z: 0, on: true, seat: 1, gait: 0.9, yaw: 0, ...p }
    const { dip, lean, twist, roll } = torsoPose(pose)
    bot.rotation.y = pose.yaw
    pelvis.position.y = -dip
    torso.rotation.set(lean, twist, roll, 'YXZ')
    const lensPoint = lens.localToWorld(new T.Vector3(15, 1630, -242))
    const head = new T.Vector3().copy(headCenter(pose))
    const distance = head.distanceTo(lensPoint)
    assert.ok(distance > 0.14 && distance < 0.15)
  }
})
