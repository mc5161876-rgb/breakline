import assert from 'node:assert/strict'
import test from 'node:test'
import { live, pickupRun, shot } from './arena-races.js'
import { graph } from '../bot-navigation.js'
import { GodDuel } from '../god-bot.js'
import { ground } from '../public/arena.js'
import { stepPlayer } from '../public/duel.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'

test('all eight live starts have room to run and block sniper fire through a shutter', () => {
  // Team seats are added in pairs. Checking all opposing pairs without
  // teammate occlusion also covers the smaller teams and a duel.
  for (const id of Object.keys(maps)) {
    const { players, config, boards } = live(id)
    for (const p of players) {
      const after = { ...p },
        jumping = { ...p }
      for (let i = 0; i < 14; i++) stepPlayer(after, 1, config, false, boards)
      stepPlayer(jumping, 16, config, false, boards)
      while (jumping.vy > 0) stepPlayer(jumping, 0, config, false, boards)
      assert.ok(after.on && Math.abs(after.y - p.y) < 0.001, id + ' seat ' + p.seat + ' support')
      assert.ok(
        Math.hypot(after.x - p.x, after.z - p.z) > 1,
        id + ' seat ' + p.seat + ' obstructed',
      )
      for (const q of players) {
        if (p.seat % 2 === q.seat % 2) continue
        // Looking only at the centre of the head misses the thin sight
        // line around a tree trunk on Canopy, especially in the outer rows.
        const head = headCenter(q)
        const sample = (x, y, z) => {
          for (const shooter of [p, jumping]) {
            const hit = shot(shooter, q, x, y, z, boards, true)
            assert.ok(!hit.hit, id + ' seat ' + p.seat + ' hit ' + q.seat + ' at ' + hit.point)
          }
        }
        for (const edge of [-0.111, 0, 0.111]) sample(head.x + edge, head.y, head.z)
        for (const x of [-0.352, 0, 0.352])
          for (const z of [-0.352, 0.352])
            for (const y of [0.08, 0.83, 1.31, 1.49]) sample(q.x + x, q.y + y, q.z + z)
      }
    }
  }
})

test('a diagonal step out of either Highline gate keeps both players behind cover', () => {
  const {
    players: [a, b],
    boards,
    config,
  } = live('highline')
  for (let n = 0; n < 19; n++) {
    for (const p of [a, b]) stepPlayer(p, 9, config, false, boards)
    for (const [p, q] of [
      [a, b],
      [b, a],
    ]) {
      const h = headCenter(q)
      assert.ok(!shot(p, q, h.x, h.y, h.z, boards, true).hit)
    }
  }
})

test('the mountain, rail and ship routes reach the same pickup from either end', () => {
  for (const id of ['ridgeline', 'highline', 'freighter', 'solstice']) {
    const game = live(id)
    const times = game.players.map((p) => pickupRun(game, p).ticks)
    for (let i = 0; i < times.length; i += 2)
      assert.ok(Math.abs(times[i] - times[i + 1]) <= 6, id + ' seat ' + i + ' times ' + times)
  }
})

test('the first steps from the Solstice and Highline outer rows stay screened', () => {
  for (const [id, seat] of [
    ['solstice', 4],
    ['highline', 2],
  ]) {
    const g = live(id)
    const runs = g.players.slice(seat, seat + 2).map((p) => pickupRun(g, p).poses)
    for (let tick = 1; tick <= 45; tick++) {
      const [a, b] = runs.map((track) => track[tick])
      for (const [p, q] of [
        [a, b],
        [b, a],
      ]) {
        const h = headCenter(q)
        assert.ok(!shot(p, q, h.x, h.y, h.z, g.boards).hit, id + ' head at ' + tick)
        assert.ok(!shot(p, q, q.x, q.y + 1.12, q.z, g.boards).hit, id + ' body at ' + tick)
      }
    }
  }
})

test('bots can use either single-column shortcut at the foot of the Hollow stairs', () => {
  const {
    players: [a],
    boards,
  } = live('hollow')
  const grid = graph('hollow')
  const entries = maps.hollow.boards.filter((b) => b.y === 0)
  assert.equal(entries.length, 4)
  for (const b of entries) {
    const side = Math.sign(b.x)
    const z = Math.round(b.z * 2) / 2
    const p = { ...a, x: 4.5 * side, z },
      goal = { x: 8 * side, z, y: ground(8 * side, z, 0, 'hollow') }
    const hp = maps.hollow.boards.map((slot, i) =>
      slot.x === b.x && slot.z === b.z ? 0 : boards[i],
    )
    for (const [from, to] of [
      [p, goal],
      [goal, p],
    ]) {
      const direct = grid.path(from, to, hp)
      assert.ok(direct.length && direct.length < grid.path(from, to, boards).length)
      assert.ok(direct.some((n) => Math.abs(n.x - b.x) < 0.1 && Math.abs(n.z - b.z) < 0.33))
    }
  }
})

test('Oil Rig searches the center and both ways around the process floor before finding a player', () => {
  const paths = [0.15, 0.4, 0.6].map((choice) => {
    const g = new GodDuel('oilrig')
    g.random = () => choice
    g.connect(0)
    g.input(0, { type: 'ready' })
    while (g.phase === 'countdown') g.tick()
    for (let n = 0; n < 160; n++) g.tick()
    const bot = g.players[1]
    assert.equal(bot.shot, 0)
    assert.ok(bot.z > -7, 'bot left the start')
    return bot.x
  })
  assert.ok(paths.some((x) => Math.abs(x) < 4))
  assert.ok(paths.some((x) => x < -6))
  assert.ok(paths.some((x) => x > 6))
})
