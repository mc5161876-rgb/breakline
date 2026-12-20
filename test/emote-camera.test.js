import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { eye, spawn, trace } from '../public/arena.js'
import { followDancer, visibleToDancer } from '../public/emote-camera.js'
import { dances } from '../public/dance-library.js'
import { maps } from '../public/maps.js'

test('Dance cameras leave the eye only when their path clears walls', () => {
  for (const map of Object.keys(maps))
    for (const seat of [0, 1]) {
      const dancer = { ...spawn(seat, map), emote: 'griddy' }
      for (const aspect of [16 / 9, 9 / 16])
        for (const reduced of [false, true]) {
          const cam = new PerspectiveCamera(54, aspect, 0.01, 100)
          const start = new Vector3(dancer.x, dancer.y + eye, dancer.z)
          cam.position.copy(start)
          if (!followDancer(cam, dancer, undefined, reduced)) {
            assert.deepEqual(cam.position, start)
            continue
          }
          const boom = cam.position.clone().sub(start)
          const hit = trace(dancer, null, boom.clone().normalize().toArray())
          assert(boom.length() + 0.219 <= hit.distance, map + ' dance camera crossed a wall')
          if (reduced) assert(Math.abs(boom.x) < 1e-8)
          assert(cam.projectionMatrix.elements.every(Number.isFinite))
          cam.updateMatrixWorld()
          const pivot = new Vector3(dancer.x, dancer.y + 0.87, dancer.z).project(cam)
          assert(Math.hypot(pivot.x, pivot.y) < 1e-6, map + ' lost dancer framing')
        }
    }
})

test('A close wall shortens the chase, then returns first person at a blocked spawn', () => {
  const cam = new PerspectiveCamera(54, 16 / 9, 0.01, 100)
  const p = { ...spawn(0), x: 0, z: 15.8, emote: 'griddy' }
  assert(followDancer(cam, p))
  const original = cam.fov
  p.z = 17.2
  assert(followDancer(cam, p))
  assert(cam.fov > original)
  p.z = 18.6
  assert(!followDancer(cam, p))
})

test('Looking at a dance cannot expose a rear or occluded opponent', () => {
  const p = { ...spawn(0), x: 0, z: 15.8, emote: 'griddy' }
  const front = { ...p, z: 12.2 },
    behind = { ...p, z: 17.8 },
    hidden = { ...p, z: 6.2 }
  assert.deepEqual(visibleToDancer(p, [behind, front, hidden]), [front])
  assert.equal(visibleToDancer(p, behind), null)
  assert.equal(visibleToDancer(p, hidden), null)
  assert.equal(visibleToDancer(p, front), front)
})

test('The chase cannot widen vision, bypass pitch, or look around smoke', () => {
  const p = { ...spawn(0), x: 0, z: 15.8, emote: 'griddy', emoteTick: 408 }
  const rival = { ...p, x: 1, z: 14.8 }
  assert.equal(visibleToDancer(p, rival, null, 16 / 9), rival)
  assert.equal(visibleToDancer(p, rival, null, 9 / 16), null)
  assert.equal(visibleToDancer({ ...p, pitch: 1 }, rival), null)
  assert.equal(visibleToDancer(p, { ...rival, x: 2 }), null)
  const cloud = { kind: 'smoke', active: true, x: 0.5, y: 0, z: 15.3, radius: 2.65 }
  assert.equal(visibleToDancer(p, rival, null, 16 / 9, [cloud]), null)
  cloud.x += 5
  assert.equal(visibleToDancer(p, rival, null, 16 / 9, [cloud]), rival)
})

test('A handstand below the Spillway crate cannot peek over the top', () => {
  const handstand = dances.find((d) => d.special === 'handstand')
  const p = { ...spawn(0), x: -5.2, z: 8.1, emote: handstand.id, emoteTick: 0 }
  const rival = { ...spawn(1), x: -5.2, z: 4.4 }
  assert.equal(visibleToDancer(p, rival), rival)
  p.emoteTick = handstand.ticks + 100
  assert.equal(visibleToDancer(p, rival), null)
})
