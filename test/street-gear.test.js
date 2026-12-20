import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { wardrobeOptions } from '../public/wardrobe.js'
import { load } from './kit-model.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { streetGear, streetPalette } = await import('../public/street-gear.js')
const { winnerDance } = await import('../public/winner-dance.js')
const { artisanGear } = await import('../public/artisan-gear.js')
hooks.deregister()

function piecesFor(body, kit) {
  return [...streetGear(body, kit), ...artisanGear(body, kit)]
}

function mount(body, kit) {
  const pieces = piecesFor(body, kit)
  for (const [bone, item] of pieces) {
    assert.ok(bone?.isBone)
    bone.add(item)
  }
  body.updateMatrixWorld(true)
  return new Map(pieces.map(([bone, item]) => [bone.name, item]))
}

for (const [sex, file] of [
  ['Male', 'rival'],
  ['Female', 'flint'],
]) {
  const roles = ['Football', 'Rapper', 'Commando']
  if (sex === 'Female') roles.push('Samurai', 'Toymaker')
  for (const role of roles) {
    const kit = { sex, role, suit: 'Standard' }
    const field = role === 'Football'
    test(role + ' ' + sex + ' shares dyes and patterns without sharing mounts', async () => {
      const original = await load(file)
      const replay = clone(original)
      const live = mount(original, kit)
      const copy = mount(replay, kit)
      assert.ok(live.size >= 3 && live.size <= 10)
      const top = live.get('Torso')
      assert.ok(top.isSkinnedMesh)
      assert.equal(top.skeleton, original.getObjectByName('Gloves').skeleton)
      assert.notEqual(top.skeleton, copy.get('Torso').skeleton)
      let tris = 0
      for (const [name, item] of live) {
        assert.equal(item.material, top.material)
        assert.equal(item.material, copy.get(name).material)
        assert.equal(item.geometry, copy.get(name).geometry)
        assert.notEqual(item, copy.get(name))
        const { attributes, index } = item.geometry
        assert.ok(attributes.position.array.every(Number.isFinite))
        assert.ok(attributes.normal.array.every(Number.isFinite))
        assert.ok(index.array.every((i) => i < attributes.position.count))
        assert.ok(attributes.dye.array.every((i) => i <= 14))
        tris += index.count / 3
      }
      assert.ok(tris < 22500)
      for (const suit of wardrobeOptions.suit) {
        const variant = { ...kit, suit }
        const changed = piecesFor(replay, variant)
        const torso = changed.find(([joint]) => joint.name === 'Torso')[1]
        // Recolouring must preserve fitted pieces, including the player number.
        for (const [joint, item] of changed) {
          assert.equal(item.geometry, live.get(joint.name).geometry)
        }
        assert.equal(torso.material === top.material, suit === 'Standard')
        assert.ok(Object.values(streetPalette(variant)).every(Number.isInteger))
      }
      const box = new T.Box3().setFromObject(top, true)
      assert.ok(box.max.y > 1.74 && box.max.y < 1.91)
      if (field || role === 'Rapper')
        for (const side of ['Left', 'Right']) {
          const shoe = live.get(side + 'Foot')
          const bounds = new T.Box3().setFromObject(shoe, true)
          assert.ok(bounds.min.y >= 0 && bounds.min.y < 0.009)
          assert.ok(bounds.max.y < 0.209)
          assert.ok(bounds.max.z - bounds.min.z > 0.29)
          assert.ok(side === 'Left' ? bounds.max.x < 0 : bounds.min.x > 0)
        }
      // No face protection intrudes into the character's forward eye line.
      const eyes = {
        Football: sex === 'Male' ? [0.007, 1.663] : [0.015, 1.624],
        Commando: sex === 'Male' ? [0.029, 1.638] : [0.019, 1.649],
        Samurai: [0.011, 1.64],
        Toymaker: [0.011, 1.636],
      }
      if (eyes[role]) {
        const [x, y] = eyes[role]
        for (const offset of [-0.031, 0.031]) {
          const sight = new T.Raycaster(
            new T.Vector3(x + offset, y, -0.12),
            new T.Vector3(0, 0, -1),
          )
          assert.equal(sight.intersectObject(top, false).length, 0)
        }
      }
    })

    test(
      role + ' ' + sex + ' keeps the hem on the waist and crown on the head through a victory',
      async () => {
        const body = await load(file)
        const live = mount(body, kit)
        const torso = live.get('Torso')
        const pelvis = body.getObjectByName('Pelvis')
        const position = torso.geometry.attributes.position
        const animate = winnerDance(body, Number(sex === 'Female'))
        const p = new T.Vector3(),
          skinned = new T.Vector3()
        for (const t of [0, 0.15, 0.32, 0.51, 0.71, 1.01, 1.51, 2.1]) {
          animate(t)
          body.updateMatrixWorld(true)
          for (let i = 0; i < position.count; i += 41) {
            p.fromBufferAttribute(position, i)
            torso.getVertexPosition(i, skinned)
            assert.ok(torso.boundingSphere.containsPoint(skinned))
            if (p.y > 0.55) assert.ok(p.distanceTo(skinned) < 0.0001)
            if (p.y < 0.025) {
              const world = skinned.applyMatrix4(torso.matrixWorld)
              const expected = p.setY(p.y + 0.916).applyMatrix4(pelvis.matrixWorld)
              assert.ok(world.distanceTo(expected) < 0.0001)
            }
          }
        }
      },
    )
  }
}

test('Home and away colours stay readable and unknown dyes fall back cleanly', () => {
  const kit = { role: 'Football', suit: 'Standard' }
  const home = streetPalette(kit)
  const away = streetPalette({ ...kit, suit: 'Glacier' })
  assert.deepEqual(home, streetPalette({ ...kit, suit: 'constructor' }))
  const light = (hex) => {
    const { r, g, b } = new T.Color(hex)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const { shirt, trim } of [home, away]) {
    const [dark, bright] = [light(shirt), light(trim)].sort((a, b) => a - b)
    assert.ok((bright + 0.05) / (dark + 0.05) > 4.5)
  }
  assert.ok(light(home.pants) < light(home.shirt))
  assert.equal(home.shirt, away.pants)
  assert.equal(home.trim, away.shirt)
  assert.equal(home.accent, away.accent)
  assert.deepEqual(streetGear(null, { role: 'Executive' }), [])
})

test('Armour and workshop accessories only replace fittings on the matching rig', () => {
  for (const role of ['Toymaker', 'Samurai'])
    assert.deepEqual(artisanGear(null, { role, sex: 'Male' }), [])
})

test('Unknown accessory dyes reuse the standard finish on each supported rig', async () => {
  const body = await load('flint')
  for (const role of ['Commando', 'Toymaker', 'Samurai']) {
    const kit = { sex: 'Female', role, suit: 'Standard' }
    const standard = artisanGear(body, { ...kit, skin: 'Default' })
    const unknown = artisanGear(body, { ...kit, suit: 'constructor', skin: '__proto__' })
    assert.equal(unknown[0][1].material, standard[0][1].material)
  }
})
