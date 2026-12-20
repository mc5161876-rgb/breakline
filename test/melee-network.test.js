import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { swingTicks, strikeTick } from '../public/duel.js'
import { griddy } from '../public/emotes.js'

function advance(game, n) {
  for (let j = 0; j < n; j++) game.tick()
}
function cut(game, actions = {}, i = 0) {
  const p = game.players[i]
  game.input(i, {
    type: 'move',
    epoch: game.epoch,
    life: p.life,
    seq: p.seq + 1,
    k: 0,
    yaw: 0,
    pitch: 0,
    knife: true,
    karambit: true,
    swing: true,
    ...actions,
  })
  game.tick()
}
function setup() {
  const game = new Game('vault')
  game.connect(0)
  game.input(0, { type: 'practice', mode: 'still', epoch: game.epoch })
  const p = game.players[0]
  Object.assign(p, { x: -5, z: 4 })
  Object.assign(game.practice.target, { x: -5, z: 2.55 })
  return game
}

test('one early packet continues on the first legal tick, with a fresh hit test at contact', () => {
  for (const lead of [1, 2, 4, 6, 9]) {
    const g = setup(),
      p = g.players[0]
    cut(g)
    advance(g, swingTicks - lead - 1)
    assert.equal(p.bladeHits, 1)
    cut(g)
    assert.equal(p.swing, lead)
    advance(g, lead - 1)
    assert.equal(p.swing, 1)
    // A missing movement packet on the ready tick cannot swallow the cut.
    g.tick()
    assert.equal(p.swing, swingTicks)
    advance(g, strikeTick - 1)
    assert.equal(p.bladeHits, 1)
    g.tick()
    assert.equal(p.bladeHits, 2)
    advance(g, swingTicks * 2)
    assert.equal(p.swing, 0)
    assert.equal(p.bladeHits, 2)
  }
})
test('coalesced late attempts produce one continuation and cannot bank further strikes', () => {
  const g = setup(),
    p = g.players[0]
  cut(g)
  advance(g, swingTicks - 10)
  for (let i = 0; i < 10; i++) cut(g)
  assert.equal(p.swing, swingTicks)
  advance(g, swingTicks)
  assert.equal(p.swing, 0)
  assert.equal(p.bladeHits, 2)
  const fresh = setup()
  cut(fresh)
  advance(fresh, swingTicks - 11)
  cut(fresh)
  advance(fresh, swingTicks)
  assert.equal(fresh.players[0].bladeHits, 1, 'an early tap was banked')
})
test('slot, utility, emote or disconnect cancels the queued cut without changing cooldown', () => {
  for (const action of [
    { karambit: false },
    { knife: false },
    { knife: false, sidearm: true },
    { utilitySlot: 0 },
    { throwSlot: 0 },
    { emote: griddy.id },
    { emote: 'stop' },
    'disconnect',
    'reset',
  ]) {
    const g = setup()
    g.config.grenades = true
    g.players[0].utilities = ['smoke', 'flash']
    cut(g)
    advance(g, swingTicks - 5)
    cut(g)
    if (action === 'disconnect') {
      g.disconnect(0)
      g.connect(0)
    } else if (action === 'reset') g.reset('warmup')
    else cut(g, { swing: false, ...action })
    advance(g, 6)
    assert.equal(g.players[0].swing, 0, JSON.stringify(action))
    advance(g, swingTicks)
    assert((g.players[0].bladeHits ?? 0) <= 1, JSON.stringify(action))
  }
})
test('a delayed cut uses current aim, and cannot leak into a new life', () => {
  const g = setup(),
    p = g.players[0]
  cut(g)
  advance(g, swingTicks - 5)
  cut(g)
  cut(g, { swing: false, yaw: Math.PI })
  advance(g, 4)
  assert(p.swing > 0)
  advance(g, strikeTick)
  assert.equal(p.bladeHits, 1)
  const match = new Game('flare', 1, 'flag')
  match.connect(0)
  match.connect(1)
  match.reset('countdown')
  match.ticks = 1
  match.tick()
  cut(match)
  advance(match, swingTicks - 5)
  cut(match)
  match.damage(0, 1000)
  advance(match, 180)
  assert.equal(match.players[0].life, 1)
  assert.equal(match.players[0].swing, 0)
  cut(match)
  assert.equal(match.players[0].swing, swingTicks, 'respawn inherited a previous cooldown')
})
test('Infected swipes repeat on time and cannot carry a queued slash through a throw', () => {
  const g = new Game('flare', 1.5, 'infected')
  g.random = () => 0
  for (let i = 0; i < 3; i++) g.connect(i)
  g.reset('countdown')
  g.ticks = 1
  g.tick()
  const i = g.players.findIndex((p) => p.infected)
  assert(i >= 0)
  const p = g.players[i]
  cut(g, {}, i)
  advance(g, swingTicks - 5)
  cut(g, {}, i)
  advance(g, 4)
  assert.equal(p.swing, swingTicks)
  advance(g, swingTicks - 5)
  cut(g, {}, i)
  advance(g, 3)
  cut(g, { swing: false, throwKnife: true }, i)
  assert(p.toss)
  assert(!p.throwKnife)
  advance(g, swingTicks - 5)
  cut(g, {}, i)
  advance(g, 5)
  assert.equal(p.swing, 0)
})

test('paired strokes preserve the leading hand across idle time, early clicks and skipped renders', () => {
  for (const ring of ['Undertow', 'Shear']) {
    const g = setup()
    g.input(0, { type: 'cosmetics', ring })
    const arm = () => g.state().players[0].swingReverse
    assert.equal(arm(), undefined)
    cut(g)
    assert.equal(arm(), false)
    advance(g, swingTicks - 4)
    cut(g)
    assert.equal(arm(), false, 'buffered strike changed the finishing hand')
    advance(g, 3)
    assert.equal(arm(), true)
    advance(g, 90)
    cut(g)
    assert.equal(arm(), false)
    advance(g, swingTicks)
    cut(g)
    assert.equal(arm(), true)
    cut(g, { knife: false, swing: false })
    assert.equal(arm(), undefined)
    advance(g, swingTicks)
    cut(g)
    assert.equal(arm(), false)
    advance(g, swingTicks)
    g.input(0, { type: 'cosmetics', ring: 'Orbit' })
    cut(g)
    assert.equal(arm(), undefined)
  }
})
