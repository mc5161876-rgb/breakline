import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { challenger, GodDuel } from '../god-bot.js'
import { trace } from '../public/arena.js'
import { challengeSummary } from '../public/challenge.js'
import { tempestCapacity, shotTicks, reloadTicks } from '../public/duel.js'
import { gearName, primaryChoices } from '../public/gear-names.js'
import { damageFor } from '../public/balance.js'
import { maps } from '../public/maps.js'

const fixed = () => 0.5
const still = () => ({ k: 0, yaw: Math.PI, pitch: 0, fire: false })
function ticks(game, n) {
  for (let i = 0; i < n; i++) game.tick()
}
function room(map = 'spillway') {
  const game = new GodDuel(map)
  game.random = fixed
  game.connect(0)
  return game
}
function live(game) {
  game.input(0, { type: 'ready' })
  assert.equal(game.phase, 'countdown')
  assert.equal(game.ticks, 240)
  assert.equal(game.elapsed, 0)
  assert.deepEqual(game.scores, [0, 0])
  ticks(game, 240)
  assert.equal(game.phase, 'live')
  assert.equal(game.ticks, 2700)
  assert.equal(game.elapsed, 0)
  assert.ok(game.players.every((p) => p.hp === 100 && p.seq === 0))
}
function move(game, seat, command) {
  game.input(seat, {
    type: 'move',
    seq: game.players[seat].seq + 1,
    epoch: game.epoch,
    ...command,
  })
}

test('the controller must see a target and react again after losing sight of it', () => {
  const [human, bot] = room().players
  const observer = Object.freeze({ ...bot, x: 0, z: 5, yaw: 0 })
  const target = (z, shot) => Object.freeze({ ...human, x: 0, z, yaw: Math.PI, shot })
  // The centre block obscures the far target. The rear target is in the
  // clear but behind the observer, outside the close-range awareness radius.
  const front = trace(observer, null, [0, 0, -1]).distance
  assert.ok(front > 3 && front < 10)
  assert.ok(trace(observer, null, [0, 0, 1]).distance > 2.75)
  const think = challenger('spillway', fixed)
  const observe = (other) =>
    Array.from({ length: 24 }, () => {
      const command = think(observer, other)
      assert.ok(Number.isFinite(command.yaw) && Number.isFinite(command.pitch))
      assert.ok(Number.isInteger(command.k) && (command.k & ~63) === 0)
      return command.fire
    })
  assert.ok(!observe(target(7.75, 0)).some(Boolean))
  assert.ok(!observe(target(-5, 1)).some(Boolean))
  const visible = observe(target(2, 1))
  const first = visible.indexOf(true)
  assert.ok(first > 0, 'no instant action on first sight')
  assert.ok(!observe(target(-5, 2)).some(Boolean), 'a sound through cover cannot grant sight')
  assert.equal(observe(target(2, 2)).indexOf(true), first)
})

test('Mercato separates the two crossing levels and the controller can navigate out', () => {
  const g = room('mercato')
  live(g)
  const [human, bot] = g.players
  const y = maps.mercato.deck.top
  Object.assign(human, { x: 0, y, z: -1, yaw: Math.PI })
  Object.assign(bot, { x: 0, y: 0, z: 1, yaw: 0 })
  const think = challenger(g.map, fixed)
  for (let i = 0; i < 24; i++) assert.equal(think(bot, human).fire, false)
  const sameLevel = { ...bot, y }
  assert.ok(Array.from({ length: 24 }, () => think(sameLevel, human).fire).some(Boolean))
  // Now use the actual moving controller from the obstructed position.
  ticks(g, g.ticks)
  assert.equal(g.phase, 'match')
  assert.equal(human.hp, 0)
})

test('challenge rules and seat one are locked while the human retains normal choices', () => {
  const g = room('mercato')
  assert.deepEqual(g.online, [true, true])
  assert.deepEqual(g.ready, [false, true])
  assert.equal(g.config.goal, 1)
  assert.equal(g.config.grenades, false)
  assert.equal(g.config.seconds, 45)
  assert.equal(g.config.pickSeconds, 4)
  const before = structuredClone(g.state())
  for (const command of [
    { type: 'settings', values: { goal: 12, seconds: 180, grenades: true, damage: 100, speed: 8 } },
    { type: 'map', map: 'highline' },
    { type: 'practice', mode: 'moving' },
    { type: 'utilities', picks: ['smoke', 'flash'] },
  ])
    g.input(0, { epoch: g.epoch, ...command })
  g.input(1, { type: 'appearance', style: 'Swift', suppressed: true })
  assert.deepEqual(g.state(), before)
  g.input(0, { type: 'appearance', style: 'Ember', suppressed: true })
  live(g)
  assert.deepEqual(g.appearance[0], { style: 'Ember', suppressed: true })
  g.input(0, { type: 'appearance', style: 'Swift' })
  assert.equal(g.appearance[0].style, 'Ember')
  move(g, 1, { ...still(), k: 8, fire: true })
  assert.equal(g.queues[1].length, 0)
  move(g, 0, { ...still(), yaw: 0, k: 8, throwSlot: 0 })
  g.tick()
  assert.equal(g.players[0].seq, 1)
  assert.ok(g.players[0].vx > 0)
  assert.deepEqual(g.effects, [])
  assert.equal(room('unknown').map, 'spillway')
})

// Feed an independent copy of the same controller through a regular room's
// public input queue. Compare full simulation state, including resolved motion,
// aim, hits, health, ammo and cooldowns, at every tick.
function compare(game, control, count) {
  const regular = new Game(game.map)
  regular.random = fixed
  regular.connect(0)
  regular.connect(1)
  regular.input(0, { type: 'settings', values: game.config })
  // Simulate the same server-assigned weapon. No client may request it.
  regular.appearance[1] = { ...game.appearance[1] }
  for (const seat of [0, 1]) regular.input(seat, { type: 'ready' })
  ticks(regular, regular.ticks)
  assert.deepEqual(game.config, regular.config)
  let reloading = false
  for (let i = 0; i < count && game.phase === 'live'; i++) {
    const [human, bot] = regular.players
    move(regular, 1, control(bot, human))
    regular.tick()
    game.tick()
    assert.deepEqual(game.players, regular.players)
    assert.deepEqual(game.cool, regular.cool)
    assert.deepEqual(game.armorSpot, regular.armorSpot)
    assert.equal(game.phase, regular.phase)
    if (bot.reload) reloading = true
  }
  return reloading
}
for (const map of Object.keys(maps)) {
  test(map + ' pursuit matches ordinary game input all the way to the result', () => {
    const g = room(map)
    live(g)
    compare(g, challenger(map, fixed), g.ticks)
    assert.equal(g.phase, 'match')
    assert.equal(g.players[0].hp, 0)
    assert.equal(g.winner, 1)
    assert.equal(g.players[1].seq, g.elapsed)
    assert.ok(g.players[1].shot > 0)
  })
}

test('only the server can issue Tempest and its first magazine has 24 rounds', () => {
  const g = room()
  assert.equal(gearName(g.appearance[1].style), 'Tempest')
  assert(!primaryChoices.includes('Tempest'))
  g.input(0, { type: 'appearance', style: 'Tempest' })
  assert.equal(g.appearance[0], null)
  live(g)
  assert.equal(g.players[1].ammo, 24)
  assert.equal(g.players[0].ammo, g.config.capacity)
  assert.equal(damageFor('Tempest'), 37)
  assert.equal(damageFor('Tempest', 34, 0, false, true), 28)
  g.brain = () => ({ ...still(), pitch: -1.2, fire: true })
  ticks(g, 40)
  assert.equal(g.players[1].shot, 10)
  assert.equal(g.players[1].lastStyle, 'Tempest')
})

test('a held trigger respects the alternating Tempest rails and reload', () => {
  const g = room()
  live(g)
  // Face the floor so the simulation outlasts a full counter and refill.
  const command = () => ({ ...still(), pitch: -1.2, fire: true })
  g.brain = command
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => shotTicks(g.config, 'Tempest', n)),
    [3, 6, 3, 6],
  )
  const last = 1 + 11 * 9 + 3
  assert.ok(compare(g, command, last))
  assert.equal(g.players[1].shot, tempestCapacity)
  assert.equal(g.players[1].ammo, 0)
  const delay = reloadTicks(g.config, 'Tempest', true)
  assert.equal(g.players[1].reload, delay)
  ticks(g, delay - 1)
  assert.equal(g.players[1].ammo, 0)
  ticks(g, 1)
  assert.equal(g.players[1].shot, tempestCapacity + 1)
  assert.equal(g.players[1].ammo, tempestCapacity - 1)
  assert.equal(g.players[0].hp, 100)
})

function faceOff(g) {
  live(g)
  g.brain = still
  Object.assign(g.players[0], { x: 0, z: 6 })
  Object.assign(g.players[1], { x: 0, z: 3 })
}
function resolve(g, human, bot, title) {
  g.brain = () => ({ ...still(), fire: bot })
  if (human) move(g, 0, { yaw: 0, pitch: 0, fire: true })
  g.tick()
  assert.equal(g.phase, 'match')
  assert.deepEqual(g.ready, [false, true])
  const result = g.state()
  assert.equal(challengeSummary(result).title, title)
  const saved = structuredClone(result.challenge)
  ticks(g, 180)
  assert.deepEqual(g.state().challenge, saved, 'an ended round counts once')
  return result
}

test('a rematch resets the board and retains attempts, wins, fastest time and result style', () => {
  const g = room()
  g.input(0, { type: 'appearance', style: 'Ember' })
  faceOff(g)
  ticks(g, 29)
  const win = resolve(g, true, false, 'Bot defeated')
  assert.deepEqual(win.scores, [1, 0])
  assert.deepEqual(win.challenge, { attempts: 1, wins: 1, best: 30, ticks: 30, style: 'Ember' })
  assert.equal(challengeSummary(win).time, '0.50s')
  g.disconnect(0)
  g.connect(0)
  assert.equal(g.phase, 'match')
  assert.deepEqual(g.state().challenge, win.challenge)
  g.input(0, { type: 'appearance', style: 'Swift' })
  assert.equal(g.state().challenge.style, 'Ember')
  faceOff(g)
  const loss = resolve(g, false, true, 'Bot wins')
  assert.deepEqual(loss.scores, [0, 1])
  assert.deepEqual(loss.challenge, { attempts: 2, wins: 1, best: 30, ticks: 1, style: 'Swift' })
  faceOff(g)
  ticks(g, 10)
  const faster = resolve(g, true, false, 'Bot defeated')
  assert.equal(faster.challenge.best, 11)
  faceOff(g)
  ticks(g, 20)
  const slower = resolve(g, true, false, 'Bot defeated')
  assert.deepEqual(slower.challenge, { attempts: 4, wins: 3, best: 11, ticks: 21, style: 'Swift' })
})

test('simultaneous eliminations end the challenge without a player win', () => {
  const g = room()
  faceOff(g)
  const result = resolve(g, true, true, 'Double KO')
  assert.deepEqual(
    result.players.map((p) => p.hp),
    [0, 0],
  )
  assert.equal(result.winner, 1)
  assert.deepEqual(result.scores, [0, 1])
  assert.equal(result.challenge.attempts, 1)
  assert.equal(result.challenge.wins, 0)
  assert.equal(result.challenge.best, null)
})

test('45 seconds requires an elimination even when ahead, including on the final tick', () => {
  const g = room()
  faceOff(g)
  ticks(g, 2699)
  assert.equal(g.phase, 'live')
  g.damage(1, 20)
  const timeout = resolve(g, false, false, 'Time’s up')
  assert.deepEqual(
    timeout.players.map((p) => p.hp),
    [100, 80],
  )
  assert.equal(timeout.winner, 1)
  assert.equal(timeout.challenge.wins, 0)
  assert.equal(timeout.challenge.ticks, 2700)
  faceOff(g)
  ticks(g, 2699)
  const last = resolve(g, true, false, 'Bot defeated')
  assert.equal(last.challenge.best, 2700)
  assert.equal(last.challenge.wins, 1)
  assert.equal(last.challenge.attempts, 2)
})

test('disconnect cancels unfinished play and rejects inputs from the abandoned round', () => {
  const g = room()
  live(g)
  ticks(g, 10)
  const old = g.epoch
  g.disconnect(0)
  assert.equal(g.phase, 'paused')
  assert.equal(g.state().challenge.ticks, 0)
  ticks(g, 100)
  g.connect(0)
  assert.equal(g.phase, 'ready')
  assert.equal(g.state().challenge.ticks, 0)
  assert.deepEqual(g.ready, [false, true])
  live(g)
  assert.notEqual(g.epoch, old)
  g.input(0, { type: 'move', epoch: old, seq: 99, fire: true, yaw: 0, pitch: 0 })
  g.tick()
  assert.equal(g.players[0].seq, 0)
  assert.equal(g.players[0].shot, 0)
  assert.equal(g.state().challenge.attempts, 0)
  assert.equal(g.state().challenge.ticks, 1)
})
