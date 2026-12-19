import assert from 'node:assert/strict'
import test from 'node:test'
import { eye, spawn } from '../public/arena.js'
import { recap, roundEnd } from '../public/round-end.js'

function duel() {
  const a = { ...spawn(0), hp: 32, vy: 1, on: false, y: 0.85, clearance: 0.85 }
  const b = { ...spawn(1), hp: 0, y: 1.7, clearance: 0.7, on: false }
  b.fatal = { zone: 'head', owner: 0, weapon: 'Surge', distance: 13.2 }
  return { players: [a, b], winner: 0, phase: 'result', round: 3 }
}

test('the victim settles on the support plane and a jumping winner lands on both screens', () => {
  for (const me of [0, 1]) {
    const match = duel()
    const original = structuredClone(match)
    const p = match.players[me]
    const camera = roundEnd(match, me, 1000, p.yaw, 0)
    for (const ms of [0, 120, 325, 680, 790, 1500, 2400]) {
      const view = { ...p, zoom: 1, y: p.y + eye }
      const rival = { ...match.players[1 - me] }
      camera.render(view, rival, 1000 + ms, false)
      for (const value of [view.x, view.y, view.z, view.yaw, view.pitch, view.zoom])
        assert(Number.isFinite(value))
      if (!ms) assert.equal(view.y, p.y + eye)
      if (ms < 1500) continue
      if (me) {
        assert(Math.abs(view.y - 1.225) < 0.001)
        assert.equal(view.lower, 1)
        assert.equal(rival.y, 0)
      } else {
        assert.equal(view.y, eye)
        assert.equal(rival.death.floor, 1)
        assert.equal(rival.death.head, true)
      }
    }
    assert.deepEqual(match, original)
  }
})

test('reduced motion removes roll, kick, lateral travel and camera magnification', () => {
  const match = duel()
  const p = match.players[1]
  const ending = roundEnd(match, 1, 0, p.yaw, 0)
  for (const time of [0, 100, 520, 720, 1500]) {
    const v = { ...p, zoom: 1 }
    ending.render(v, null, time, true)
    assert.deepEqual([v.x, v.z, v.roll ?? 0, v.zoom], [p.x, p.z, 0, 1])
  }
})

test('recaps use the lethal hit, including trades and self-inflicted fire', () => {
  const match = duel()
  assert.equal(recap(match, 0).title, 'Round won')
  assert.equal(recap(match, 1).title, 'Round lost')
  assert.match(recap(match, 1).detail, /FAMAS.*Headshot.*13 m/)
  match.players[1].fatal = { zone: 'fire', owner: 1 }
  assert.equal(recap(match, 0).detail, 'Own Molotov')
  match.players[0].hp = 0
  match.winner = -1
  assert.equal(recap(match, 1).title, 'Double KO')
})
