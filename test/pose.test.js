import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { eye, spawn, trace } from '../public/arena.js'
import { headCenter, torsoPose } from '../public/pose.js'

test('head checks follow the displayed torso through turns, strides, jumps and reloads', () => {
  for (const seat of [0, 1]) {
    for (const reloadProgress of [0, 0.45, 1]) {
      for (const on of [true, false]) {
        const target = {
          ...spawn(seat),
          x: 0,
          z: 3,
          y: on ? 0 : 0.47,
          yaw: 1.18,
          pitch: -0.32,
          vx: 4,
          gait: 1.1,
          on,
          reloadProgress,
        }
        const { dip, lean, twist, roll } = torsoPose(target)
        const visible = new T.Vector3(0.026, 1.665 - 0.916, -0.1)
          .applyEuler(new T.Euler(lean, twist, roll, 'YXZ'))
          .add(new T.Vector3(0, 0.916 - dip, 0))
          .applyAxisAngle(new T.Vector3(0, 1, 0), target.yaw)
          .add(new T.Vector3(target.x, target.y, target.z))
        const center = headCenter(target)
        assert.ok(visible.distanceTo(new T.Vector3(center.x, center.y, center.z)) < 1e-8)
        const player = { ...spawn(0), x: visible.x, z: 6, y: visible.y - eye }
        assert.equal(trace(player, target).headshot, true)
        assert.equal(trace({ ...player, x: player.x + 0.16 }, target).hit, false)
      }
    }
  }
})
