import assert from 'node:assert/strict'
import test from 'node:test'
import { contactPath, movementSounds, spatial, hearingRange } from '../public/contacts.js'
import { acousticSpace } from '../public/match-sound.js'
import { maps } from '../public/maps.js'

const point = (x, z, y = 0, yaw = 0) => ({ x, y, z, yaw })
const crossing = (x) => contactPath('spillway', point(x, 3), point(x, -3), 'step', 'concrete')

test('full cover, low cover and open ground attenuate the same event in order', () => {
  const open = crossing(3),
    low = crossing(4.6),
    wall = crossing(0)
  assert(open.gain > 0.3 && open.gain < 0.5)
  assert(open.gain > low.gain && low.gain > wall.gain && wall.gain > 0)
  assert(open.cutoff > low.cutoff && low.cutoff > wall.cutoff && wall.cutoff > 1000)
  for (const x of [3, 4.6, 0]) {
    const other = contactPath(
      'spillway',
      point(-x, -3, 0, Math.PI),
      point(-x, 3),
      'step',
      'concrete',
    )
    assert.deepEqual(crossing(x), other, 'the environments are symmetric under the side swap')
  }
})

test('separate levels sound covered from above and below the Mercato crossing', () => {
  const top = point(0, 0, maps.mercato.deck.top),
    under = point(0, 0)
  assert.equal(acousticSpace('mercato', top), 'mercato')
  assert.equal(acousticSpace('mercato', under), 'arcade')
  const up = contactPath('mercato', under, top, 'step', 'tile')
  const down = contactPath('mercato', top, under, 'step', 'tile')
  assert.deepEqual(up, down)
  assert(up.gain < 0.38 && up.gain > 0.23 && up.cutoff < 2500)
  assert.equal(contactPath('mercato', top, point(0, 1, top.y), 'step', 'tile').gain, 0.74)
})

test('ears follow the camera and keep a subtle distinction between front and back', () => {
  const origin = point(3, 3),
    turned = point(3, 3, 0, Math.PI),
    left = point(2, 3),
    right = point(4, 3)
  assert(spatial(origin, left).pan < 0 && spatial(origin, right).pan > 0)
  assert(spatial(turned, left).pan > 0 && spatial(turned, right).pan < 0)
  const sound = (p) => contactPath('spillway', p, point(3, 1), 'step', 'concrete')
  assert.equal(sound(origin).gain, sound(turned).gain)
  assert(sound(origin).cutoff > sound(turned).cutoff)
})

test('rival steps have a map-specific fade, with silent walking and a hard cap even on steel', () => {
  const listener = point(7, 8)
  const path = (action, d, mat = 'concrete') =>
    contactPath('spillway', listener, point(7, 8 - d), action, mat)
  for (const [id, limit] of Object.entries({ mercato: 10, spillway: 10.5, highline: 12, summit: 12, breakwater: 12 })) {
    assert.equal(hearingRange(id, 'step', 'concrete'), limit)
    for (const mat of ['metal', 'tile', 'concrete', 'wood', 'snow', 'gravel']) {
      const max = hearingRange(id, 'step', mat)
      assert(max > 7 && max <= 12)
      assert.equal(hearingRange(id, 'walk', mat), 0)
      assert(hearingRange(id, 'jump', mat) < max)
      assert(hearingRange(id, 'land', mat) > max && hearingRange(id, 'land', mat) <= 13.5)
      assert.equal(contactPath(id, listener, listener, 'walk', mat).gain, 0)
      assert.equal(contactPath(id, listener, point(7, 8 - max), 'step', mat, max).gain, 0)
    }
  }
  assert.equal(path('walk', 0.25).gain, 0)
  assert.equal(path('walk', 8).gain, 0)
  assert(path('step', 8).gain < 0.16 && path('step', 8).gain > 0)
  assert.equal(path('step', 9, 'snow').gain, 0)
  assert(path('step', 10, 'metal').gain > path('step', 10, 'concrete').gain)
  assert(path('land', 11.5, 'metal').gain > path('step', 11.5, 'metal').gain)
  let last = Infinity
  for (let d = 0.25; d < 18; d += 0.25) {
    const { gain, cutoff } = path('step', d)
    assert(gain <= last && gain >= 0)
    if (d > 1.6 && d <= 10.5) assert(gain < last)
    if (gain > 0) assert(Number.isFinite(cutoff))
    last = gain
  }
  assert.equal(
    contactPath('spillway', point(0, 4), point(0, -4), 'step', 'concrete').gain,
    0,
    'the solid hub blocks the far crossing',
  )
})

test('the actual cue for an opponent uses this path while the local boot stays unfiltered', () => {
  const moves = []
  const step = movementSounds((name, options) => moves.push({ name, ...options }))
  const a = { ...point(0, -3), hp: 100, on: true, gait: Math.PI - 0.1, vz: -4 }
  const b = { ...a, z: -3.1, gait: Math.PI + 0.15 }
  const listener = point(0, 3)
  const remote = spatial(listener, b)
  step(0, b, a, {}, 'spillway')
  step(1, b, a, remote, 'spillway')
  step(2, { ...b, walk: true }, a, remote, 'spillway')
  assert.equal(moves.length, 2, 'a quiet footfall on the far side is inaudible')
  assert.equal(moves[0].cutoff, undefined)
  assert(moves[1].gain < remote.gain && moves[1].cutoff < 3000)
  assert.equal(moves[1].material, 'concrete')
  assert(!Object.hasOwn(moves[1], 'listener'))
})

test('nearby surface strikes pan from the visible contact and cover reduces both tone and reach', async () => {
  const { playImpact } = await import('../public/match-sound.js')
  const listener = point(0, 4)
  function cue(source, material = 'wood') {
    let hit
    playImpact(
      (name, options, at) => {
        hit = { name, options, at }
      },
      'spillway',
      listener,
      material,
      source,
      0.25,
    )
    return hit
  }
  for (const mat of ['steel', 'wood', 'stone', 'gravel', 'tile', 'snow']) {
    const left = cue(point(-2, 4, 0.95), mat),
      right = cue(point(2, 4, 0.95), mat)
    assert.equal(left.at, 0.25)
    assert.equal(left.name, 'impact-' + mat)
    assert(left.options.pan < 0 && right.options.pan > 0)
    assert.equal(left.options.gain, right.options.gain)
    assert.equal(cue(point(0, -13, 0.95), mat), undefined)
  }
  const near = cue(point(0, 1.5, 1.6)),
    blocked = cue(point(0, -2, 1.6))
  assert(near.options.gain > blocked.options.gain && blocked.options.gain > 0)
  assert(near.options.cutoff > blocked.options.cutoff)
  assert.equal(cue(point(0, -7, 1.6)), undefined)
  assert.equal(cue(point(0, 1.5, 1.6), 'unknown'), undefined)
})

test('Summit separates covered footsteps from the bridge above', () => {
  const over = point(0, 0, maps.summit.deck.top)
  const under = point(0, 0)
  assert.equal(acousticSpace('summit', under), 'underpass')
  assert.equal(acousticSpace('summit', over), 'summit')
  assert.equal(acousticSpace('summit', point(0, 4)), 'summit')
  const path = contactPath('summit', under, over, 'step', 'metal')
  assert(path.gain > 0 && path.gain < 0.4 && path.cutoff < 2500)
})
