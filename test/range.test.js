import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'

// The lane at x = 6.5 on Highline is level and clear over the full distance.
// Each case gets a fresh game. Compare the first impact even for a burst.
function hit(mode, style, distance, { head = false, damage } = {}) {
  const g = new Game('highline')
  g.connect(0)
  if (damage !== undefined) g.input(0, { type: 'settings', values: { damage } })
  if (mode === 'live') {
    g.connect(1)
    for (const seat of [0, 1]) g.input(seat, { type: 'ready' })
  } else {
    g.input(0, { type: 'practice', mode: 'still', epoch: g.epoch })
  }
  g.input(0, { type: 'appearance', style })
  while (g.phase === 'countdown') g.tick()
  assert.equal(g.phase, mode === 'live' ? 'live' : 'warmup')
  const p = g.players[0]
  const target = mode === 'live' ? g.players[1] : g.practice.target
  // The torso starts 0.36 m in front of the player center. Place the front
  // surface precisely at the requested ray distance, 0.5 m below eye level.
  const pitch = head ? 0 : -Math.asin(0.5 / distance)
  const gap = head ? distance : distance * Math.cos(pitch) + 0.36
  Object.assign(p, { x: 6.5, z: 18 })
  Object.assign(target, { x: 6.5, z: 18 - gap })
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    seq: 1,
    yaw: 0,
    pitch,
    fire: true,
    // The client cannot supply a more favorable impact distance or damage.
    distance: 0,
    impact: { distance: 0 },
    damage: 100,
  })
  g.tick()
  assert.equal(p.lastStyle, style)
  assert.equal(p.shot, 1)
  assert.equal(p.impact.hit, true)
  assert.equal(p.impact.headshot, head)
  assert.equal(p.impact.legshot, false)
  if (!head) assert.ok(Math.abs(p.impact.distance - distance) < 1e-8)
  if (mode === 'practice') {
    assert.equal(g.practice.hits, 1)
    assert.equal(g.practice.downs, Number(head))
    assert.equal(g.players[1].hp, 100)
    assert.deepEqual(g.scores, [0, 0])
  } else {
    assert.equal(g.phase, head ? 'result' : 'live')
    assert.deepEqual(g.scores, [Number(head), 0])
  }
  return 100 - target.hp
}

for (const mode of ['live', 'practice']) {
  test(
    mode + ' Swift body damage follows server impact distance, including rounding and limits',
    () => {
      // Just below each rounding threshold the target center is already past it.
      const samples = [
        [4, 22],
        [8, 22],
        [8.9, 22],
        [9.1, 21],
        [12, 20],
        [18, 17],
        [24, 14],
        [26.9, 13],
        [27.1, 12],
        [28, 12],
        [34, 12],
      ]
      for (const [distance, loss] of samples)
        assert.equal(hit(mode, 'Swift', distance), loss, 'Swift at ' + distance + ' m')
    },
  )

  test(mode + ' Delta and Surge keep room damage at short, middle and long range', () => {
    for (const distance of [4, 18, 34]) {
      for (const style of ['Delta', 'Surge']) {
        assert.equal(hit(mode, style, distance), 34)
        assert.equal(hit(mode, style, distance, { damage: 41 }), 41)
      }
    }
    assert.equal(hit(mode, 'Swift', 18, { damage: 41 }), 17)
  })

  test(mode + ' Swift headshots still take full health at every range', () => {
    for (const distance of [4, 18, 34])
      assert.equal(hit(mode, 'Swift', distance, { head: true }), 100)
  })
}
