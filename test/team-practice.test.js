import test from 'node:test'
import assert from 'node:assert/strict'
import { BotMatch, TeamPractice } from '../team-practice.js'
import { Game } from '../game.js'
import { heading } from '../god-bot.js'
import { maps } from '../public/maps.js'
import { playerName } from '../public/player-names.js'
import { crouchBit, crouchTicks } from '../public/stance.js'
import { sanitizeWardrobe } from '../public/wardrobe.js'

function advance(game, ticks) {
  for (let t = 0; t < ticks; t++) game.tick()
}

function ready(g) {
  g.input(0, { type: 'ready', epoch: g.epoch })
  assert.equal(g.phase, 'countdown')
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
}

function live(map, size = 1, difficulty = 'normal', series = 1) {
  const g = new TeamPractice(map, size, difficulty, series)
  g.random = () => 0.5
  g.connect(0)
  ready(g)
  return g
}

function position(g, host, bot) {
  const [a, b] = g.players
  Object.assign(a, host)
  Object.assign(b, bot)
  a.yaw = heading(a, b)
  b.yaw = heading(b, a)
  return [a, b]
}

test('team practice has the real elimination roster and no placeholder or client-controlled bot seats', () => {
  for (const size of [1, 2, 3, 4]) {
    const g = new TeamPractice('highline', size, 'normal', 5)
    g.connect(1)
    assert.equal(g.phase, 'warmup')
    g.connect(0)
    assert.equal(g.phase, 'ready')
    assert(g.online.every(Boolean))
    assert.deepEqual(g.ready, [false, ...Array(size * 2 - 1).fill(true)])
    const state = g.state()
    assert.deepEqual(state.botMatch, { difficulty: 'normal', series: 5 })
    assert(!('hunt' in state || 'challenge' in state || 'agents' in state))
    assert.equal(state.mode, 'elimination')
    assert.equal(state.config.goal, 3)
    assert.equal(state.config.grenades, false)
    assert.equal(state.players.length, size * 2)
    assert(state.players.every((p) => p.hp === 100))
    assert.deepEqual(state.armorSpot, new Game('highline', size).armorSpot)
    assert.equal(new Set(state.names).size, size * 2)
    for (let i = 1; i < state.players.length; i++) {
      const { wardrobe } = state.appearance[i]
      assert.match(playerName(state, i), /^Bot /)
      assert.deepEqual(wardrobe, sanitizeWardrobe(wardrobe))
      assert.equal(wardrobe.suit, i % 2 ? 'Canyon' : 'Marine')
      g.input(i, { type: 'appearance', style: 'Spas' })
      g.input(i, { type: 'playerName', name: 'Impostor' })
      g.input(i, { type: 'ready', epoch: g.epoch })
      assert.notEqual(g.appearance[i].style, 'Spas')
      assert.equal(g.names[i], state.names[i])
    }
    g.input(0, { type: 'settings', values: { goal: 1, grenades: true } })
    g.input(0, { type: 'appearance', style: 'Spas' })
    g.input(0, { type: 'cosmetics', wardrobe: { role: 'Ninja', sex: 'Female' } })
    g.input(0, { type: 'playerName', name: 'Guest Pilot' })
    ready(g)
    assert.equal(g.config.goal, 3)
    assert.equal(g.config.grenades, false)
    assert.equal(g.names[0], 'Guest Pilot')
    assert.equal(g.appearance[0].style, 'Spas')
    assert.equal(g.appearance[0].wardrobe.role, 'Ninja')
    g.input(1, { type: 'move', epoch: g.epoch, seq: 100, k: 1, yaw: 0, pitch: 0, fire: true })
    assert.equal(g.queues[1].length, 0)
    advance(g, 18)
    for (const bot of g.players.slice(1)) assert.equal(bot.seq, 18)
  }
  const g = new TeamPractice('spillway', 99, '__proto__', 2)
  assert.deepEqual(g.state().botMatch, { difficulty: 'normal', series: 1 })
  assert.equal(g.teamSize, 1)
})

test('each arena produces a real engagement from the normal starts against a silent player', () => {
  for (const map of Object.keys(maps)) {
    const g = live(map, 1, 'hard')
    const bot = g.players[1]
    const { x, z } = bot
    let elapsed = 0
    while (g.phase === 'live' && elapsed++ < 60 * 40) g.tick()
    assert(Math.hypot(bot.x - x, bot.z - z) > 1, map)
    assert(bot.shot > 0, map)
    assert.equal(g.players[0].hp, 0, map)
    assert.equal(g.phase, 'match', map)
    assert.equal(g.winner, 1, map)
  }
})

test('reaction time changes with difficulty and the same low cover supports firing from a crouch', () => {
  const delays = []
  for (const level of ['easy', 'normal', 'hard']) {
    const g = live('spillway', 1, level)
    const [host, bot] = position(g, { x: 3, z: 7 }, { x: -7, z: 7 })
    while (!bot.shot && bot.seq < 60) g.tick()
    assert.equal(bot.shot, 1)
    assert.equal(bot.crouch, 1)
    assert.equal(host.hp, 66)
    delays.push(bot.seq)
  }
  assert(delays[0] > delays[1] && delays[1] > delays[2] && delays[2] >= 16)
})

test('bots duck to reload behind the teller guard and stand to take a new sightline', () => {
  const g = live('vault')
  const [host, bot] = position(g, { x: -3, z: -8 }, { x: -1.5, z: -2 })
  advance(g, 9)
  bot.ammo--
  g.requestReload(1)
  advance(g, crouchTicks + 2)
  assert(bot.reload > 0)
  assert.equal(bot.crouch, 1)
  assert.equal(bot.shot, 0)
  advance(g, bot.reload)
  assert.equal(bot.crouch, 0)
  assert.equal(bot.shot, 0)
  advance(g, 35)
  assert(bot.shot > 0 && host.hp < 100)
})

test('a player disappearing behind the teller guard cannot be tracked through cover', () => {
  const g = live('vault', 1, 'hard')
  const [host, bot] = position(g, { x: -1.5, z: -2 }, { x: -3, z: -8 })
  for (let t = 0; t < 34; t++) {
    g.input(0, {
      type: 'move',
      seq: host.seq + 1,
      epoch: g.epoch,
      k: crouchBit,
      yaw: host.yaw,
      pitch: 0,
    })
    g.tick()
  }
  assert.equal(host.crouch, 1)
  assert.equal(bot.shot, 0)
  assert(bot.z > -7)
})

test('a teammate in the line of fire prompts a sidestep before firing', () => {
  const g = live('spillway', 2, 'hard')
  const [host, bot] = position(g, { x: 3, z: 7 }, { x: -7, z: 7 })
  Object.assign(g.players[2], { x: -9, z: 10 })
  Object.assign(g.players[3], { x: -1, z: 7, yaw: heading({ x: -1, z: 7 }, host) })
  advance(g, 12)
  assert(Math.abs(bot.z - 7) > 0.6)
  assert.equal(bot.shot, 0)
  advance(g, 20)
  assert(bot.shot > 0)
  assert.equal(bot.impact.target, 0)
})

test('the living teammates keep playing after human elimination instead of ending the drill', () => {
  const g = live('oilrig', 4)
  g.damage(0, 100)
  g.tick()
  assert.equal(g.phase, 'live')
  const host = g.players[0]
  const firstSeq = host.seq
  while (g.phase === 'live') g.tick()
  assert.equal(host.seq, firstSeq)
  assert(g.players.slice(1).some((p) => p.shot > 0))
  assert(g.players.slice(1).filter((p) => !p.hp).length >= 3)
  assert.equal(g.phase, 'match')
  assert.equal(g.scores[0] + g.scores[1], 1)
})

test('rejoining preserves the series score and resets live controllers, and a rematch starts clean', () => {
  const g = live('mercato', 3, 'normal', 3)
  g.finish(0)
  advance(g, g.ticks)
  assert.equal(g.phase, 'countdown')
  advance(g, g.ticks + 10)
  const old = g.players[1]
  const epoch = g.epoch
  g.disconnect(0)
  assert.equal(g.phase, 'paused')
  advance(g, 60)
  g.connect(0)
  assert.equal(g.phase, 'ready')
  assert(g.ready.slice(1).every(Boolean))
  assert.deepEqual(g.scores, [1, 0])
  g.input(0, { type: 'ready', epoch })
  assert.equal(g.phase, 'ready')
  ready(g)
  assert.notEqual(g.players[1], old)
  advance(g, 12)
  assert.equal(old.seq, 10)
  assert.equal(g.players[1].seq, 12)
  g.finish(0)
  assert.equal(g.phase, 'match')
  g.disconnect(0)
  g.connect(0)
  assert.equal(g.phase, 'match')
  assert.deepEqual(g.scores, [2, 0])
  ready(g)
  assert.deepEqual(g.scores, [0, 0])
  assert.equal(g.round, 1)
})

test('the scout leads an active second wave and roles rotate between rounds', () => {
  const g = live('freighter', 4, 'normal', 3)
  function opening() {
    const start = structuredClone(g.players)
    advance(g, 45)
    const travel = g.players.map((p, i) => Math.hypot(p.x - start[i].x, p.z - start[i].z))
    assert(
      travel.slice(1).every((m) => m > 0.8),
      'every bot leaves its starting point',
    )
    assert(g.players.slice(1).some((p) => p.walk))
    return travel
  }
  const first = opening()
  assert(first[1] > first[7] + 1)
  g.finish(0)
  advance(g, g.ticks)
  advance(g, g.ticks)
  const second = opening()
  assert(second[7] > second[1] + 1)
})

test('mixed matches control only bot seats, ready on rematch and can win the weapon ladder or spread infection', () => {
  for (const mode of ['elimination', 'flag', 'infected', 'gun']) {
    const map = mode === 'flag' ? 'flare' : 'mercato'
    const size = mode === 'infected' || mode === 'gun' ? 1.5 : 2
    const bots = Array.from({ length: size * 2 }, (_, i) => i !== 0 && i !== 2)
    const g = new BotMatch(map, size, mode, 1, bots, 'hard')
    g.random = () => 0.5
    g.connect(0)
    g.connect(2)
    assert.deepEqual(g.ready, bots)
    for (const i of [0, 2]) g.input(i, { type: 'ready', epoch: g.epoch })
    advance(g, g.ticks + 6)
    assert.equal(g.players[0].seq, 0)
    assert.equal(g.players[2].seq, 0)
    assert(g.players[1].seq > 0)
    if (mode === 'gun' || mode === 'infected') {
      for (let n = 0; n < 18000 && g.phase === 'live'; n++) g.tick()
      assert.equal(g.phase, 'match')
      assert.equal(g.winner, 1)
      if (g.gun) assert(g.gun.levels[1] >= 8)
      if (g.infection) assert(g.players.every((p) => p.infected))
    } else g.finish(0)
    assert.equal(g.phase, 'match')
    assert.deepEqual(g.ready, bots)
    for (const i of [0, 2]) g.input(i, { type: 'ready', epoch: g.epoch })
    assert.equal(g.phase, 'countdown')
    assert.equal(g.agents.length, bots.filter(Boolean).length)
  }
})
