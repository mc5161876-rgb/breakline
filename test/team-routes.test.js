import assert from 'node:assert/strict'
import test from 'node:test'
import { graph, heading, navigator } from '../bot-navigation.js'
import { clear } from '../god-bot.js'
import { sideRoute, sideRoutes } from '../team-routes.js'
import { TeamPractice } from '../team-practice.js'
import { stepPlayer } from '../public/duel.js'
import { maps } from '../public/maps.js'
import { damagePanel } from '../public/vault-panels.js'
import { live } from './arena-races.js'

test('a side route is optional and restricted to the rotating rear slot in larger teams', () => {
  const map = 'oilrig'
  const grid = graph(map)
  for (const teamSize of [1, 2, 3, 4]) {
    for (let role = 0; role < teamSize; role++) {
      const choose = (n) => sideRoute({ map, teamSize, random: () => n }, 0, role, grid)
      assert.equal(!!choose(0), teamSize >= 3 && role === teamSize - 1)
      assert.equal(choose(0.99), undefined)
    }
  }
})

test('Freighter trios only take the exposed hull with a teammate on that wing', () => {
  const game = { map: 'freighter', teamSize: 3, random: () => 0 }
  for (const team of [0, 1]) {
    const choose = (flank) => sideRoute(game, team, 2, graph(game.map), flank)
    assert.equal(choose(1), undefined)
    assert.equal(choose(-1).at(-1).y, 9.5)
  }
})

function travel(game, p, to) {
  const drive = navigator(game.map)
  for (let t = 0; t < 900; t++) {
    const command = drive.follow(p, to, game.boards)
    if (!command) break
    p.yaw = command.yaw
    p.pitch = command.pitch
    stepPlayer(p, command.k, game.config, false, game.boards)
  }
  assert.ok(
    p.on && Math.abs(p.y - to.y) < 0.13 && Math.hypot(p.x - to.x, p.z - to.z) < 0.44,
    game.map + ' seat ' + p.seat + ' to ' + [to.x, to.y, to.z].join('/'),
  )
}

test('both teams can take every detour and return to the pickup, with intact or open panels', () => {
  for (const id of Object.keys(maps)) {
    if (!sideRoutes(id, 1)) continue
    const game = live(id)
    const grid = graph(id)
    for (const open of [false, true]) {
      if (open) game.boards?.fill(0)
      for (const start of game.players) {
        for (const end of sideRoutes(id, start.seat % 2 ? -1 : 1)) {
          const p = { ...start }
          for (const point of [end.via, end, game.armorSpot]) {
            if (!point) continue
            const node = grid.nearest(point, game.boards)
            assert.ok(grid.reachable.has(node))
            assert.ok(Math.hypot(node.x - point.x, node.y - point.y, node.z - point.z) < 0.2)
            travel(game, p, node)
          }
        }
      }
    }
  }
})

function flanker(map) {
  const game = new TeamPractice(map, 4, 'normal')
  game.random = () => 0.01
  game.connect(0)
  game.input(0, { type: 'ready', epoch: game.epoch })
  while (game.phase === 'countdown') game.tick()
  const { p, think } = game.agents.find((agent) => agent.p.seat === 6)
  const q = game.players[1]
  for (const other of game.players) {
    if (other !== p && other !== q) other.hp = 0
  }
  return { game, p, q, think }
}

test('a flanker in the pump lab needs an open pane and a fresh reaction before firing', () => {
  const { game, p, q, think } = flanker('flare')
  Object.assign(p, { x: 10.6, z: 8.5, pitch: 0 })
  Object.assign(q, { x: 10.6, z: 5.5 })
  p.yaw = heading(p, q)
  const aim = { ...q, y: 1.32 }
  assert.equal(clear(p, aim, game.boards), false)
  for (let i = 0; i < 60; i++) assert.equal(think().fire, false)
  const boards = maps.flare.boards
  const pane = boards.findIndex((b) => b.glass && b.z === 6.91)
  assert.ok(pane >= 0)
  damagePanel(game.boards, boards, pane, 1)
  assert.equal(clear(p, aim, game.boards), true)
  let first
  for (let i = 1; i <= 60; i++) {
    const command = think()
    p.yaw = command.yaw
    p.pitch = command.pitch
    if (command.fire) {
      first = i
      break
    }
  }
  assert.ok(first >= 24 && first < 60)
})

test('a shot from behind interrupts a flank on damage without an instant return shot', () => {
  const { game, p, q, think } = flanker('freighter')
  Object.assign(p, { x: 0, z: 7, yaw: Math.PI, pitch: 0 })
  Object.assign(q, { x: 0, z: -4 })
  for (let i = 0; i < 13; i++) think()
  q.shot = 1
  game.damage(p.seat, 13, false, q.seat)
  for (let i = 0; i < 60; i++) {
    const command = think()
    p.yaw = command.yaw
    p.pitch = command.pitch
    stepPlayer(p, command.k, game.config, false, game.boards)
    if (command.fire) {
      assert.ok(i > 24)
      assert.ok(Math.cos(p.yaw - heading(p, q)) > 0.96)
      return
    }
  }
  assert.fail('ignored nearby fire while taking the outer route')
})
