import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { ladder, gunMenu } from '../public/gun-game.js'
import { maps } from '../public/maps.js'
import { matchCast } from '../public/finale-ui.js'
import { primaryChoices } from '../public/gear-names.js'
import { stepPlayer } from '../public/duel.js'
import { allyInLine } from '../public/ally-block.js'

function ready(game) {
  for (const i of game.online.keys()) game.input(i, { type: 'ready', epoch: game.epoch })
  assert.equal(game.phase, 'countdown')
  for (let i = 0; i < 180; i++) game.tick()
  assert.equal(game.phase, 'live')
}
function match(count = 3, map = 'spillway') {
  const g = new Game(map, count / 2, 'gun')
  g.random = () => 0.5
  for (let i = 0; i < count; i++) g.connect(i)
  ready(g)
  return g
}
function input(g, i, m) {
  const p = g.players[i]
  g.input(i, {
    type: 'move',
    epoch: g.epoch,
    life: p.life,
    seq: p.seq + 1,
    yaw: 0,
    pitch: -0.15,
    ...m,
  })
}
function line(g) {
  Object.assign(g.players[2], { x: 0, y: 0, z: 16, yaw: 0, pitch: -0.15 })
  Object.assign(g.players[0], { x: 0, y: 0, z: 14.6, hp: 1 })
  Object.assign(g.players[1], { x: 7, y: 0, z: 16 })
}

test('odd FFA seat wins through all guns then knife, with rematch and no team protection', () => {
  const g = match()
  assert.deepEqual(new Set(ladder), new Set([...primaryChoices, 'Cove', 'Knife']))
  assert(!g.allies(0, 2))
  assert(!allyInLine(g.players[0], [g.players[2]], g.state()))
  for (const [level, weapon] of ladder.entries()) {
    line(g)
    const p = g.players[2]
    assert.equal(p.sidearm ? 'Cove' : p.knife ? 'Knife' : g.appearance[2].style, weapon)
    input(g, 2, { fire: true, swing: true, knife: true, scoped: true })
    for (let tick = 0; tick < 40 && g.gun.levels[2] === level; tick++) g.tick()
    assert.equal(g.gun.levels[2], level + 1, weapon)
    assert.equal(g.players[0].hp, 0)
    assert.equal(g.gun.deaths[0], level + 1)
    if (weapon === 'Knife') break
    assert.equal(g.phase, 'live')
    g.tick()
    assert.equal(g.players[0].life, level + 1)
    assert.equal(g.players[0].hp, 100)
    input(g, 0, { fire: true, life: level })
    assert.equal(g.queues[0].length, 0)
  }
  assert.equal(g.winner, 2)
  assert.equal(g.phase, 'match')
  const s = { ...g.state(), online: g.online }
  assert.equal(matchCast(s, null, 2).winner.seat, 2)
  assert.equal(matchCast(s, null, 2).loser.seat, 0)
  assert.equal(gunMenu(s, 2, 'Spillway', '').title, 'You won')
  ready(g)
  assert.deepEqual(g.gun.levels, [0, 0, 0])
  assert.deepEqual(g.gun.deaths, [0, 0, 0])
})

test('the server owns every gear change and protects the loadout between stages', () => {
  const g = match(2)
  g.input(0, { type: 'appearance', style: 'Spas', suppressed: true, epoch: g.epoch })
  g.input(0, { type: 'settings', values: { grenades: true } })
  input(g, 0, {
    sidearm: true,
    knife: true,
    karambit: true,
    swing: true,
    utilitySlot: 0,
    throwSlot: 0,
  })
  g.tick()
  const p = g.players[0]
  assert(!p.knife && !p.sidearm && !p.karambit && !p.swing && !p.utility)
  assert.equal(g.appearance[0].style, 'Ember')
  assert.equal(g.config.grenades, false)
  assert(!g.armorSpot)
})

test('all arena starts spread eight independent players across supported ground', () => {
  for (const map of Object.keys(maps)) {
    const g = match(8, map)
    for (const p of g.players) {
      const before = { ...p }
      stepPlayer(p, 0, g.config, false, g.boards)
      assert(Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z) < 0.1, map)
      for (const other of g.players)
        if (p !== other) assert(Math.hypot(p.x - other.x, p.y - other.y, p.z - other.z) > 1.25, map)
    }
  }
})
