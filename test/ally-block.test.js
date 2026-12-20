import assert from 'node:assert/strict'
import test from 'node:test'
import { allyInLine } from '../public/ally-block.js'
import { eyeHeight } from '../public/stance.js'
import { spawn } from '../public/arena.js'
import { maps } from '../public/maps.js'

const state = { map: 'spillway', phase: 'live' }
const base = { ...spawn(0), hp: 100, on: true, x: 0, y: 0, z: 7.5, yaw: 0, pitch: -0.21 }
const view = { ...base, y: eyeHeight(base) }
const ally = { ...base, seat: 2, z: 6.89, yaw: Math.PI }
test('ally hint identifies a nearby live teammate in the shot, with or without the threat beyond', () => {
  assert(allyInLine(view, [ally], state))
  assert(allyInLine(view, [{ ...ally, seat: 1, z: 6 }, ally], state))
  assert(!allyInLine(view, [{ ...ally, seat: 1 }], state))
  for (const patch of [
    { death: {} },
    { hp: 0 },
    { x: 1 },
    { z: 8.11 },
    { z: 5.9 },
    { crouch: 1 },
  ]) {
    assert(!allyInLine(view, [{ ...ally, ...patch }], state), JSON.stringify(patch))
  }
  assert(!allyInLine(view, ally, state))
  assert(!allyInLine(view, [ally], { ...state, phase: 'match' }))
  assert(!allyInLine({ ...view, hp: 0 }, [ally], state))
  assert(allyInLine({ ...view, pitch: -0.98 }, [{ ...ally, crouch: 1 }], state))
})
test('allegiance changes on an infection, independent of seat', () => {
  const outbreak = { ...state, infection: {} }
  assert(allyInLine(view, [{ ...ally, seat: 1 }], outbreak))
  assert(!allyInLine(view, [{ ...ally, infected: true }], outbreak))
  assert(allyInLine({ ...view, infected: true }, [{ ...ally, infected: true, seat: 3 }], outbreak))
})
test('a solid overhead beam blocks the local cue just like a shot', () => {
  const target = maps.spillway.boxes.find((b) => b.d < 0.27 && b.h > 1.7 && b.w > 1.2)
  assert(target)
  const start = { ...view, x: target.x, y: target.y + 1.55, z: target.z + 0.54, pitch: 0 }
  const seat = { ...ally, x: target.x, y: target.y, z: target.z - 0.54 }
  assert(!allyInLine(start, [seat], state))
  assert(allyInLine({ ...start, z: target.z + 1.2 }, [{ ...seat, z: target.z + 0.62 }], state))
})
