import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { leverCapacity } from '../public/duel.js'

const hooks = registerHooks({
  resolve(id, context, next) {
    return next(id === './three.js' ? 'three' : id, context)
  },
})
const { supportModel, animatePrimaryAction } = await import('../public/support-models.js')
hooks.deregister()

test('Lever keeps the receiver up between inserts and stows the round on interruption', () => {
  const root = supportModel('Lever')
  const round = root.getObjectByName('Lever_Mag')
  for (const reloadStartAmmo of [0, leverCapacity - 3]) {
    const frame = (ammo, t) => animatePrimaryAction(root, Infinity, t, { reloadStartAmmo, ammo })
    assert.equal(frame(reloadStartAmmo, 0).roll, 0)
    for (let ammo = reloadStartAmmo; ammo < leverCapacity; ammo++) {
      assert.equal(frame(ammo, 0.53).roll, 1)
      assert.ok(round.visible)
      const x = round.position.x
      frame(ammo, 0.73)
      assert.ok(round.position.x > x)
      const end = frame(ammo, 0.999)
      assert.equal(round.visible, false)
      if (ammo + 1 < leverCapacity) {
        const next = frame(ammo + 1, 0)
        assert.equal(end.roll, 1)
        assert.equal(next.roll, 1)
        assert.ok(next.palm.distanceTo(end.palm) < 0.001)
      } else assert.equal(end.reach, 0)
    }
    assert.equal(frame(reloadStartAmmo, 1).roll, 0)
    assert.equal(round.visible, false)
  }
})

test('LMG opens its cover before exchanging one box, then guides the belt and latches', () => {
  const root = supportModel('Belt')
  const box = root.getObjectByName('Belt_Mag')
  const cover = root.getObjectByName('Belt_Cover')
  const feed = root.getObjectByName('Belt_Feed')
  for (const ammo of [0, 30]) {
    const frame = (t) => animatePrimaryAction(root, Infinity, t, { ammo })
    frame(0.26)
    assert.ok(cover.rotation.x < -1)
    assert.equal(feed.visible, ammo > 0)
    assert.equal(box.position.length(), 0)
    frame(0.43)
    assert.ok(box.position.y < -4)
    assert.equal(feed.parent, box)
    const guiding = frame(0.75)
    assert.equal(guiding.guide, 1)
    assert.equal(box.position.length(), 0)
    assert.ok(feed.visible)
    frame(0.99)
    assert.equal(Math.abs(cover.rotation.x), 0)
    assert.equal(feed.position.length(), 0)
    assert.equal(root.getObjectByName('Belt_Spent'), undefined)
    assert.deepEqual(frame(0.75).palm, guiding.palm)
  }
})
