import assert from 'node:assert/strict'
import test from 'node:test'
import { graph, navigator } from '../bot-navigation.js'
import { GodDuel } from '../god-bot.js'
import { TeamPractice } from '../team-practice.js'
import { stepPlayer } from '../public/duel.js'
import { machinery } from '../public/engine-room.js'
import { crouchBit } from '../public/stance.js'
import { live } from './arena-races.js'

function move(game, p, command) {
  p.yaw = command.yaw
  p.pitch = command.pitch
  stepPlayer(p, command.k, game.config, false, game.boards)
}

test('Solstice bots traverse both stairs and emergency hatches in both directions', () => {
  const game = live('solstice')
  const grid = graph(game.map)
  for (const s of [1, -1]) {
    const p = game.players[s > 0 ? 0 : 1]
    const travel = (goal) => {
      const nav = navigator(game.map)
      const steps = new Set()
      let climbed = false
      for (let i = 0; i < 480; i++) {
        const cmd = nav.follow(p, goal, game.boards)
        if (!cmd) break
        move(game, p, cmd)
        if (p.climbing) climbed = true
        if (p.on && p.y > machinery.floor && p.y < 0) steps.add(p.y)
      }
      assert.ok(p.on && Math.hypot(p.x - goal.x, p.y - goal.y, p.z - goal.z) < 0.44)
      return { steps: steps.size, climbed }
    }
    const x = machinery.stair * s
    const top = grid.nearest({ x, y: 0, z: 17 * s })
    const foot = grid.nearest({ x, y: machinery.floor, z: 11 * s })
    const [, hatch] = [...grid.mounts].find(([l]) => l.bottom < 0 && l.z * s > 0)
    travel(top)
    assert.ok(travel(foot).steps >= 8)
    assert.ok(travel(top).steps >= 8)
    travel(hatch.upper)
    travel(hatch.lower)
    assert.ok(travel(hatch.upper).climbed)
  }
})

function start(game, draw = 0.52) {
  game.random = () => draw
  game.connect(0)
  game.input(0, { type: 'ready', epoch: game.epoch })
  while (game.phase === 'countdown') game.tick()
  assert.equal(game.phase, 'live')
}

test('Solstice team flankers cross below deck and surface through the far hatch', () => {
  for (const size of [3, 4]) {
    for (const s of [1, -1]) {
      const game = new TeamPractice('solstice', size, 'normal')
      start(game)
      const seat = (size - 1) * 2 + (s > 0 ? 0 : 1)
      const { p, think } = game.agents.find((a) => a.p.seat === seat)
      // Isolate the opening route from contact with the other team.
      for (const q of game.players) if (q !== p) q.hp = 0
      let entered = false
      let climbed = false
      for (let i = 0; i < 900; i++) {
        move(game, p, think())
        if (p.y === machinery.floor && p.z * s > 5) entered = true
        if (p.climbing && p.z * s < 0) climbed = true
        if (p.on && p.y === 0 && p.z * s < 0) break
      }
      assert.ok(entered && climbed && p.on && p.y === 0, 'flanker ' + seat)
    }
  }
})

test('God Bot searches the engines and the blind side of the bar for a silent survivor', () => {
  for (const [x, z, y = machinery.floor, draw = 0.1] of [
    [-9, 3],
    [5, -1],
    [-3.5, -9],
    [9, 9],
    [10, -24, 0, 0.35],
  ]) {
    const game = new GodDuel('solstice')
    start(game, draw)
    const [p, bot] = game.players
    Object.assign(p, { x, y, z })
    while (game.phase === 'live') {
      game.input(0, {
        type: 'move',
        seq: p.seq + 1,
        k: crouchBit,
        yaw: 0,
        pitch: 0,
        epoch: game.epoch,
      })
      game.tick()
    }
    assert.ok(bot.shot && p.hp === 0, 'missed ' + x + '/' + z)
  }
})
