import test from 'node:test'
import assert from 'node:assert/strict'
import { mouseLook, mouseDefaults } from '../public/aim.js'

test('Default mouse movement preserves the original turn rate in both directions', () => {
  for (const delta of [-100, 0, 100]) {
    const result = mouseLook(mouseDefaults, 0.25, -0.2, delta, -delta)
    assert.deepEqual(result, { yaw: 0.25 - delta * 0.002, pitch: -0.2 + delta * 0.002 })
  }
})

test('Vertical scale and inversion leave horizontal turns alone and respect look limits', () => {
  const options = { sensitivity: 5, verticalScale: 2, invertY: true }
  assert.deepEqual(mouseLook(options, 0, 0, 10, 10), { yaw: -0.1, pitch: 0.2 })
  assert.deepEqual(mouseLook(options, 0, 0, 10, 1000), { yaw: -0.1, pitch: 1.5 })
  assert.deepEqual(mouseLook(options, 0, 0, 10, -1000), { yaw: -0.1, pitch: -1.5 })
})
