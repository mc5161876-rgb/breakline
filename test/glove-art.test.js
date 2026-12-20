import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { cosmetics } from '../public/cosmetics.js'
import { sanitizeWardrobe, wardrobeOptions } from '../public/wardrobe.js'
import { load } from './kit-model.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { dress, dressHands } = await import('../public/outfit.js')
const { emoteGlove } = await import('../public/emote-gloves.js')
const { gloveStyles } = await import('../public/glove-embroidery.js')
const { glovePanels } = await import('../public/glove-finish.js')
const { dyes } = await import('../public/outfit-gear.js')
hooks.deregister()
const prints = Object.keys(gloveStyles)

test('stitched gloves round-trip independently of clothing and weapons', () => {
  assert.deepEqual(prints, ['Relay', 'Breaker', 'Apex'])
  assert.deepEqual(wardrobeOptions.suit, Object.keys(dyes))
  assert.deepEqual(wardrobeOptions.gloves, [...wardrobeOptions.suit, ...prints])
  for (const gloves of prints) {
    const raw = {
      wardrobe: { ...sanitizeWardrobe({ paint: 'Koi', suit: 'Rally' }), gloves },
      blade: 'Butterfly',
      ring: 'Shear',
    }
    assert.deepEqual(cosmetics(JSON.parse(JSON.stringify(raw))), raw)
    assert.equal(sanitizeWardrobe({ suit: gloves }).suit, 'Standard')
  }
  for (const gloves of ['relay', 'constructor', ['Apex'], null, { id: 'Breaker' }])
    assert.equal(sanitizeWardrobe({ gloves }).gloves, 'Standard')
})

function checkPanels(geometry) {
  const uv = geometry.attributes.gloveUv
  assert.equal(uv.count, geometry.attributes.position.count)
  const panels = new Set()
  for (let i = 0; i < uv.count; i++) {
    const a = uv.getX(i) * 1024,
      b = uv.getY(i) * 1024
    if (!a && !b) continue
    const key = Object.keys(glovePanels).find((id) => {
      const [x, y, w, h] = glovePanels[id]
      return a >= x - 0.1 && a <= x + w + 0.1 && b >= y - 0.1 && b <= y + h + 0.1
    })
    assert.ok(key, 'missing atlas panel at vertex ' + i)
    panels.add(key)
  }
  for (const id of ['palm', 'finger', 'cuff']) assert.ok(panels.has(id), id)
}

for (const [file, rig] of [
  ['rival', 'Harbor'],
  ['flint', 'Flint'],
]) {
  test(
    rig + ' keeps stitched glove panels on the existing bones, with independent peer materials',
    async () => {
      const source = await load(file)
      const player = clone(source),
        peer = clone(source)
      const left = player.getObjectByName('Gloves'),
        right = peer.getObjectByName('Gloves')
      const { geometry, skeleton, material } = left
      const { position, skinWeight, skinIndex } = geometry.attributes
      const hands = await load(file === 'rival' ? 'hands' : 'flint-hands')
      const factory = new Map()
      hands.traverse((o) => {
        if (o.isMesh) factory.set(o, o.material)
      })
      const variants = new Set()
      let uv
      for (const gloves of [...prints, ...prints]) {
        const kit = sanitizeWardrobe({ gloves, suit: 'Glacier' })
        dress(player, kit)
        dressHands(hands, kit)
        assert.equal(left.geometry, geometry)
        assert.equal(left.skeleton, skeleton)
        assert.equal(geometry.attributes.position, position)
        assert.equal(geometry.attributes.skinWeight, skinWeight)
        assert.equal(geometry.attributes.skinIndex, skinIndex)
        assert.equal(right.material, material)
        assert.equal(left.material.userData.cloth, gloves)
        assert.equal(player.getObjectByName(rig).material.userData.cloth, 'Glacier')
        variants.add(left.material)
        if (!uv) {
          checkPanels(geometry)
          uv = geometry.attributes.gloveUv
        }
        assert.equal(geometry.attributes.gloveUv, uv)
        for (const [mesh, original] of factory)
          assert.equal(
            mesh.material.userData.cloth,
            /Sleeve|shirt|Forearm/.test(original.name) ? 'Glacier' : gloves,
          )
      }
      assert.equal(variants.size, prints.length)
      dress(player)
      dressHands(hands, sanitizeWardrobe())
      assert.equal(left.material, material)
      for (const [mesh, original] of factory) assert.equal(mesh.material, original)
    },
  )
}

test('both articulated emote hands share the panel treatment and retain every pose', () => {
  const plain = emoteGlove(-1, 'Graphite')
  assert.ok(!plain.geometry.hasAttribute('gloveUv'))
  for (const gloves of prints) {
    const hand = emoteGlove(-1, gloves)
    const other = emoteGlove(1, gloves)
    assert.equal(hand.material, other.material)
    assert.equal(hand.geometry, other.geometry)
    assert.equal(hand.material.userData.cloth, gloves)
    assert.equal(hand.geometry.index.count, plain.geometry.index.count)
    assert.deepEqual(
      hand.geometry.attributes.position.array,
      plain.geometry.attributes.position.array,
    )
    for (const [i, morph] of hand.geometry.morphAttributes.position.entries())
      assert.deepEqual(morph.array, plain.geometry.morphAttributes.position[i].array)
    checkPanels(hand.geometry)
  }
})
