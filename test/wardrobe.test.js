import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import * as T from 'three'
import { load } from './kit-model.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import {
  wardrobeOptions,
  sanitizeWardrobe,
  outfits,
  outfitName,
  rigIndex,
} from '../public/wardrobe.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { champion } = await import('../public/champion.js')
const { dress, dressHands } = await import('../public/outfit.js')
const { paintGun } = await import('../public/gun-finish.js')
hooks.deregister()

test('a cosmetic ID cannot switch seats or add fields, and automatic bodies still follow the seat', () => {
  const base = {
    rig: 'Auto',
    head: 'Standard',
    vest: 'Standard',
    suit: 'Standard',
    gloves: 'Standard',
    paint: 'Standard',
  }
  const input = Object.assign(Object.create({ head: 'Pilot' }), {
    vest: ['Rescue'],
    rig: 1,
    seat: 0,
    paint: 'Koi',
    suit: 'toString',
    gloves: 'Marine',
  })
  assert.deepEqual(sanitizeWardrobe(input), { ...base, paint: 'Koi', gloves: 'Marine' })
  for (const raw of [null, true, '__proto__', false, [], { head: '<b>' }])
    assert.deepEqual(sanitizeWardrobe(raw), base)
  for (let i = 0; i < 8; i++) {
    assert.equal(rigIndex(null, i), i % 2)
    assert.equal(rigIndex(base, i), i % 2)
    assert.equal(rigIndex({ rig: 'Harbor' }, i), 0)
    assert.equal(rigIndex({ rig: 'Flint' }, i), 1)
  }
  assert.ok(outfits.length >= 14)
  assert.equal(new Set(outfits.map((o) => o.name)).size, outfits.length)
  for (const { name, kit } of outfits)
    assert.equal(outfitName(sanitizeWardrobe({ ...kit, paint: 'Koi' })), name)
})

for (const [file, rig] of [
  ['rival', 'Harbor'],
  ['flint', 'Flint'],
]) {
  test(
    rig + ' attachments follow the original torso, share geometry and leave the source rig intact',
    async () => {
      const original = await load(file)
      const a = clone(original),
        b = clone(original)
      const suit = a.getObjectByName(rig)
      const torso = a.getObjectByName('Torso')
      const material = suit.material,
        bones = suit.skeleton
      const gloves = a.getObjectByName('Gloves')
      const leather = gloves.material
      for (const [part, ids, caption] of [
        ['head', wardrobeOptions.head, 'Headgear'],
        ['vest', wardrobeOptions.vest, 'Carrier'],
      ]) {
        for (const name of ids.slice(1)) {
          const kit = sanitizeWardrobe({ [part]: name, suit: 'Marine', gloves: 'Rally' })
          assert.ok(dress(a, kit))
          assert.ok(
            !dress(a, { ...kit, paint: 'Polar' }),
            'repainting the gun must not rebuild the suit',
          )
          dress(b, { ...kit, suit: 'Glacier' })
          const prop = a.getObjectByName(caption + ' · ' + name)
          const peer = b.getObjectByName(prop.name)
          assert.equal(prop.parent, torso)
          assert.notEqual(prop, peer)
          assert.equal(prop.geometry, peer.geometry)
          assert.notEqual(prop.material, peer.material)
          assert.equal(suit.skeleton, bones)
          assert.equal(suit.material.normalMap, material.normalMap)
          assert.equal(suit.material.userData.cloth, kit.suit)
          assert.equal(gloves.material.userData.cloth, kit.gloves)
          const g = prop.geometry
          assert.ok(g.index.count / 3 < 10000)
          for (const attr of Object.values(g.attributes))
            assert.ok(attr.array.every(Number.isFinite))
          a.updateMatrixWorld(true)
          const box = new T.Box3().setFromObject(prop, true)
          assert.ok(
            box.min.x > -0.4 && box.max.x < 0.4 && box.min.y > 0.7 && box.max.y < 1.88,
            name + ' ' + JSON.stringify(box),
          )
        }
      }
      assert.equal(original.getObjectByName(rig).material, material)
      assert.equal(original.getObjectByName('Gloves').material, leather)
      const kit = sanitizeWardrobe(outfits[0].kit)
      dress(a, kit)
      const colored = suit.material
      dress(a, kit, true)
      assert.equal(a.getObjectByName('Filter hood').visible, true)
      assert.equal(a.getObjectByName('Headgear · Diver'), undefined)
      assert.equal(a.getObjectByName('Carrier · Rescue'), undefined)
      assert.equal(gloves.material, leather)
      dress(a, kit)
      assert.equal(a.getObjectByName('Filter hood').visible, false)
      assert.equal(suit.material, colored)
      if (rig === 'Flint') {
        champion(a, true)
        dress(a, kit)
        assert.equal(a.getObjectByName('Headgear · Diver'), undefined)
        assert.equal(suit.material.name, 'Flint | Champion')
        champion(a, false)
        dress(a, kit)
        assert.equal(suit.material, colored)
        assert.equal(a.getObjectByName('Champion').visible, false)
      }
      dress(a)
      assert.equal(suit.material, material)
      assert.equal(gloves.material, leather)
    },
  )
  test(rig + ' keeps carrier-specific details separate and restores undressed gear', async () => {
    const body = await load(file)
    const mesh = body.getObjectByName(rig)
    const base = mesh.material
    const variants = new Set()
    for (const [index, vest] of wardrobeOptions.vest.entries()) {
      dress(body, sanitizeWardrobe({ rig, vest, suit: 'Marine' }))
      variants.add(mesh.material)
      const shader = { ...T.ShaderLib.standard, uniforms: {} }
      mesh.material.onBeforeCompile(shader)
      assert.equal(shader.uniforms.carrierStyle.value, index)
      assert.equal(shader.uniforms.mountaineer.value, Number(rig === 'Flint'))
      assert.equal(mesh.material.map, base.map)
    }
    assert.equal(variants.size, wardrobeOptions.vest.length)
    dress(body, sanitizeWardrobe({ rig }))
    const insignia = mesh.material
    assert.notEqual(insignia, base)
    dress(body)
    assert.equal(mesh.material, base)
    dress(body, sanitizeWardrobe({ rig }))
    assert.equal(mesh.material, insignia)
  })
  test(
    rig + ' in-hand cloth and glove dyes can be changed independently and restored',
    async () => {
      const hands = await load(file === 'rival' ? 'hands' : 'flint-hands')
      const materials = new Map()
      hands.traverse((o) => {
        if (o.isMesh) materials.set(o, o.material)
      })
      dressHands(hands, sanitizeWardrobe({ suit: 'Rally', gloves: 'Abyss' }))
      for (const [o, m] of materials) {
        assert.notEqual(o.material, m)
        assert.equal(
          o.material.userData.cloth,
          /Sleeve|shirt|Forearm/.test(m.name) ? 'Rally' : 'Abyss',
        )
        assert.equal(o.material.map, m.map)
      }
      dressHands(hands, sanitizeWardrobe())
      for (const [o, m] of materials) assert.equal(o.material, m)
    },
  )
}

test('a borrowed or cloned weapon can take a second finish without staining the original', async () => {
  const props = await load('props')
  const model = props.getObjectByName('Delta')
  const receiver = model.getObjectByName('Delta_Body')
  const pick = (root) => root.getObjectByProperty('isMesh', true)
  const factory = pick(receiver).material
  paintGun(model, 'Disco')
  const paint = pick(receiver).material
  assert.equal(paint.userData.paint, 'Disco')
  const rival = model.clone()
  const peer = rival.getObjectByName(receiver.name)
  paintGun(rival, 'Gilded')
  assert.equal(pick(peer).material.userData.paint, 'Gilded')
  assert.equal(pick(receiver).material, paint)
  paintGun(rival)
  assert.equal(pick(peer).material, factory)
  for (const id of ['Tempest', 'Deagle']) {
    rival.name = id
    paintGun(rival, 'Gilded')
    assert.equal(pick(peer).material, factory)
  }
})
