import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from '../public/arena.js'
import { cycleMotion, headCenter, torsoPose } from '../public/pose.js'

test('single-shot cycle holds the accent through its trip and yields to reloads', () => {
  for (const progress of [undefined, -1, 0, 1, 2]) assert.equal(cycleMotion(progress), null)
  for (const reload of [0, 0.5, 0.999]) assert.equal(cycleMotion(0.5, reload), null)
  assert.equal(cycleMotion(0.32).grasp, 1)
  assert.equal(cycleMotion(0.32).pull, 0)
  assert.equal(cycleMotion(0.5).pull, 1)
  assert.equal(cycleMotion(0.67).pull, 0)
  assert.equal(cycleMotion(0.67).grasp, 1)
  assert.equal(cycleMotion(0.96).grasp, 0)
  for (let frame = 1; frame < 60; frame++) {
    const pose = cycleMotion(frame / 60)
    if (pose.pull > 0) assert.equal(pose.grasp, 1)
    assert.equal(pose.dip, 0)
    assert.equal(pose.reach, 0)
  }
})

test('cosmetic cycling never moves the torso or head target', () => {
  for (const seat of [0, 1]) {
    const player = { ...spawn(seat), yaw: 0.2, pitch: -0.17, gait: 0.73, vx: 3 }
    for (const cycleProgress of [0.16, 0.5, 0.7, 1]) {
      const animated = { ...player, cycleProgress }
      assert.deepEqual(torsoPose(animated), torsoPose(player))
      assert.deepEqual(headCenter(animated), headCenter(player))
    }
  }
})
