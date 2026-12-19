import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { isSniper, shotTicks } from '../public/duel.js'
import { armorSpots, maps } from '../public/maps.js'

function advance(g, ticks) {
  for (let i = 0; i < ticks; i++) g.tick()
}

function duel({ map = 'spillway', seat = 0, style = 'Delta', damage } = {}) {
  const g = new Game(map)
  g.connect(0)
  g.connect(1)
  if (damage !== undefined) g.input(0, { type: 'settings', values: { damage } })
  g.input(seat, { type: 'appearance', style })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  assert.deepEqual(g.state().armorSpot, armorSpots[map])
  return g
}

function lineUp(g, seat, armored = true) {
  const target = g.players[1 - seat]
  if (armored) {
    Object.assign(target, g.state().armorSpot)
    g.tick()
    assert.equal(g.state().armorSpot, null)
    assert.equal(target.armor, 2 * g.config.damage)
  }
  g.players.forEach((p, i) => Object.assign(p, { x: 0, y: 0, z: i ? 3 : 6 }))
  return target
}

function move(g, i, options) {
  const p = g.players[i]
  g.input(i, { type: 'move', epoch: g.epoch, seq: p.seq + 1, yaw: p.yaw, pitch: 0, ...options })
  g.tick()
}

function hit(g, seat, zone = 'body') {
  const p = g.players[seat]
  const style = g.appearance[seat].style
  const before = p.shot
  if (p.burst) {
    advance(g, shotTicks(g.config, style))
  } else {
    if (before) {
      move(g, seat, { fire: false })
      advance(g, 60)
    }
    // Deliberately send incorrect client labels. The server classifies its own trace.
    move(g, seat, {
      fire: true,
      scoped: isSniper(style),
      pitch: { head: 0, body: -0.1, leg: -0.4 }[zone],
      headshot: zone !== 'head',
      legshot: zone !== 'leg',
    })
  }
  assert.equal(p.shot, before + 1)
  assert.equal(p.impact.hit, true)
  assert.equal(p.impact.headshot, zone === 'head')
  assert.equal(p.impact.legshot, zone === 'leg')
}

for (const map of Object.keys(maps)) {
  test(map + ' awards one pickup to the nearest player and leaves a tie unclaimed', () => {
    for (const seat of [0, 1]) {
      const g = duel({ map })
      const spot = armorSpots[map]
      g.players.forEach((p, i) => Object.assign(p, spot, { x: spot.x + (i ? 0.5 : -0.5) }))
      g.tick()
      assert.deepEqual(g.state().armorSpot, spot)
      assert.deepEqual(
        g.players.map((p) => p.armor),
        [0, 0],
      )
      g.players[seat].x = spot.x + 0.1
      g.tick()
      assert.equal(g.state().armorSpot, null)
      assert.equal(g.players[seat].armor, 68)
      Object.assign(g.players[1 - seat], spot)
      advance(g, 600)
      assert.equal(g.players[1 - seat].armor, 0)
      assert.equal(g.players[seat].armor, 68)
      assert.equal(g.state().armorSpot, null)
    }
  })
}

for (const map of ['mercato', 'summit', 'flare']) {
  test(map + ' keeps the pickup on the bridge even when a player jumps directly below', () => {
    const g = duel({ map })
    const spot = armorSpots[map]
    Object.assign(g.players[0], spot, { y: 0 })
    move(g, 0, { k: 16 })
    assert.ok(g.players[0].y > 0)
    advance(g, 45)
    assert.deepEqual(g.state().armorSpot, spot)
    Object.assign(g.players[1], spot, { x: spot.x + 0.5 })
    g.tick()
    assert.deepEqual(
      g.players.map((p) => p.armor),
      [0, 68],
    )
    assert.equal(g.state().armorSpot, null)
  })
}

for (const style of ['Delta', 'Ember', 'Surge']) {
  test(style + ' needs five default body hits against armor, from either seat', () => {
    for (const seat of [0, 1]) {
      const g = duel({ seat, style })
      const p = lineUp(g, seat)
      for (const [hp, armor] of [
        [100, 34],
        [100, 0],
        [66, 0],
        [32, 0],
        [0, 0],
      ]) {
        hit(g, seat)
        assert.deepEqual([p.hp, p.armor], [hp, armor])
        assert.equal(g.phase, hp ? 'live' : 'result')
      }
      assert.equal(g.winner, seat)
      assert.equal(g.scores[seat], 1)
    }
  })
}

for (const style of ['Ridge', 'Quarry']) {
  test(style + ' takes two scoped body hits even with a custom armor pool over 100', () => {
    for (const damage of [34, 60]) {
      for (const seat of [0, 1]) {
        const g = duel({ seat, style, damage })
        const p = lineUp(g, seat)
        hit(g, seat)
        assert.deepEqual([p.hp, p.armor], [Math.min(100, 2 * damage), 0])
        assert.equal(g.phase, 'live')
        hit(g, seat)
        assert.equal(p.hp, 0)
        assert.equal(g.winner, seat)
      }
    }
  })

  test(style + ' leg hits cost 85 HP with or without armor', () => {
    for (const armored of [true, false]) {
      const g = duel({ style })
      const p = lineUp(g, 0, armored)
      hit(g, 0, 'leg')
      assert.deepEqual([p.hp, p.armor], [15, armored ? 68 : 0])
      assert.equal(g.phase, 'live')
    }
  })
}

test('headshots bypass armor and the next round starts with a fresh, unclaimed pickup', () => {
  for (const style of ['Ember', 'Quarry']) {
    const g = duel({ style })
    const p = lineUp(g, 0)
    hit(g, 0, 'head')
    assert.deepEqual([p.hp, p.armor], [0, 68])
    assert.equal(g.phase, 'result')
    assert.equal(g.state().armorSpot, null)
    advance(g, g.ticks)
    assert.equal(g.round, 2)
    assert.equal(g.phase, 'countdown')
    assert.deepEqual(
      g.players.map((p) => [p.hp, p.armor]),
      [
        [100, 0],
        [100, 0],
      ],
    )
    assert.deepEqual(g.state().armorSpot, armorSpots[g.map])
    advance(g, g.ticks)
    lineUp(g, 1)
  }
})

test('leg hits on Mercato use the player’s height above the bridge deck', () => {
  const g = duel({ map: 'mercato', seat: 1, style: 'Ridge' })
  const [target, shooter] = g.players
  Object.assign(target, g.state().armorSpot)
  Object.assign(shooter, { x: 3, y: target.y, z: 0, yaw: Math.PI / 2 })
  g.tick()
  hit(g, 1, 'leg')
  assert.deepEqual([target.hp, target.armor], [15, 68])
})

test('health regenerates independently and never restores partial or spent armor', () => {
  const g = duel()
  const p = lineUp(g, 0)
  hit(g, 0)
  hit(g, 0, 'leg')
  assert.deepEqual([p.hp, p.armor], [66, 34])
  advance(g, 600)
  assert.deepEqual([p.hp, p.armor], [100, 34])
  hit(g, 0)
  advance(g, 600)
  assert.deepEqual([p.hp, p.armor], [100, 0])
  assert.equal(g.state().armorSpot, null)
})

test('a pickup on the impact tick absorbs the hit and starts the full recovery delay', () => {
  const g = duel()
  const [a, b] = g.players
  Object.assign(b, g.state().armorSpot)
  Object.assign(a, { x: b.x, z: b.z + 3 })
  hit(g, 0)
  assert.deepEqual([b.hp, b.armor, b.regenWait], [100, 34, 360])
  assert.equal(g.state().armorSpot, null)
})
