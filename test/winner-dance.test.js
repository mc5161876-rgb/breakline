import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import * as T from 'three'
import { load } from './kit-model.js'
import { outfits } from '../public/wardrobe.js'
import { squeezes } from '../public/finale.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { winnerDance } = await import('../public/winner-dance.js')
const { clownSuit } = await import('../public/clown-suit.js')
const { dress } = await import('../public/outfit.js')
hooks.deregister()

for (const [rig, file] of ['rival', 'flint'].entries()) {
  test(file + ' runner-up touches the nose at each horn note, then releases it', async () => {
    const body = await load(file)
    const animate = clownSuit(body, rig)
    const gloves = body.getObjectByName('Gloves')
    const nose = body.getObjectByName('Rubber nose')
    const p = new T.Vector3()
    function touch(t, compact = 0) {
      animate(t, false, compact)
      body.updateMatrixWorld(true)
      // Measure deformed glove vertices against the changing ellipsoid.
      const relative = nose.matrixWorld.clone().invert().multiply(gloves.matrixWorld)
      let least = Infinity
      for (let i = 0; i < gloves.geometry.attributes.position.count; i++) {
        const radius = gloves.getVertexPosition(i, p).applyMatrix4(relative).length()
        least = Math.min(least, radius)
      }
      return least
    }
    assert(touch(0) > 3)
    for (const cue of squeezes) {
      assert(touch(cue - 0.12) > 2)
      assert(touch(cue) < 1.1)
      const pressed = touch(cue + 0.02)
      assert(pressed < 1 && pressed > 0.65)
      assert(Math.abs(touch(cue + 0.02, 1) - pressed) < 1e-8, 'phone framing changed nose contact')
      assert(nose.scale.y > nose.scale.x * 1.6)
      assert(touch(cue + 0.16) > 2)
      assert(touch(cue + 0.16, 1) > 2)
    }
    assert(touch(2.2) > 3)
    assert.equal(nose.scale.y, nose.scale.x)
  })
  test(
    file + ' winner plants both boots, follows one jump and can scrub back to the final pump',
    async () => {
      const body = await load(file)
      dress(body, outfits[rig ? 4 : 0].kit)
      const joints = body.getObjectByName('Gloves').skeleton.bones
      const soles = ['Left', 'Right'].map((side) => {
        const bone = body.getObjectByName(side + 'Foot')
        const height = bone.getWorldPosition(new T.Vector3()).y
        return { bone, toe: new T.Vector3(0, -height, -0.165) }
      })
      const animate = winnerDance(body, rig)
      const place = (t) => {
        animate(t)
        body.updateMatrixWorld(true)
      }
      place(0)
      for (const leg of soles) leg.planted = leg.bone.localToWorld(leg.toe.clone())
      let previous
      // A 240 Hz playback exposes one-frame snaps and planted-foot sliding
      // that a small selection of stills could miss.
      for (let i = 0; i <= 528; i++) {
        const t = i / 240
        place(t)
        const air = t > 0.3 && t < 0.71
        const elevation = air ? (0.43 * 4 * (t - 0.3) * (0.71 - t)) / (0.41 * 0.41) : 0
        assert(Math.abs(elevation - body.position.y) < 1e-8)
        for (const leg of soles) {
          const sole = leg.bone.localToWorld(leg.toe.clone())
          assert(sole.y >= elevation - 1e-6)
          if (!air) assert(sole.distanceTo(leg.planted) < 1e-5, 'boot slip at ' + t)
        }
        for (const bone of joints) {
          assert(Math.abs(bone.quaternion.lengthSq() - 1) < 1e-7)
          assert(bone.matrixWorld.elements.every(Number.isFinite))
        }
        const frame = joints.map((bone) => bone.getWorldPosition(new T.Vector3()))
        if (previous)
          for (const [index, point] of frame.entries()) {
            assert(point.distanceTo(previous[index]) < 0.063, 'joint snap at ' + t)
          }
        previous = frame
      }
      // Use the deformed skin and real attachments, including the backpack,
      // to check the shot on both rigs. Joint locations alone miss fingertips.
      const heights = []
      for (const t of [0, 0.163, 0.3, 0.505, 0.71, 0.834, 1.17, 1.31, 1.48, 2.2]) {
        place(t)
        const bounds = new T.Box3().setFromObject(body, true)
        assert(bounds.min.y >= -1e-5 && bounds.max.y < 2.56, 'vertical bounds at ' + t)
        assert(bounds.min.x > -0.86 && bounds.max.x < 0.86, 'horizontal bounds at ' + t)
        if (t !== 0.505) assert(Math.abs(bounds.min.y) < 0.006, 'contact at ' + t)
        heights.push(bounds.max.y)
      }
      assert(heights[0] - heights[1] > 0.2, 'anticipation')
      assert(heights[3] > 2.41, 'hands rise above the airborne head')
      assert(heights[6] - heights[7] > 0.18 && heights[8] - heights[7] > 0.18, 'fist pump')
      const still = () => {
        place(1.48)
        return joints.flatMap((bone) => bone.matrixWorld.toArray())
      }
      const held = still()
      place(0.428)
      assert.deepEqual(still(), held, 'reduced motion pose is independent of earlier samples')
    },
  )
}
