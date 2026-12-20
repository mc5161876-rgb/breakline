import assert from 'node:assert/strict'
import test from 'node:test'
import { strikeTick, swingTicks } from '../public/duel.js'
import { Game } from '../game.js'
import { maps } from '../public/maps.js'
import { advanceUtility } from '../public/utility.js'

function advance(g, n) {
  for (let j = 0; j < n; j++) g.tick()
}
function send(g, i, type, args) {
  g.input(i, { type, epoch: g.epoch, ...args })
}
function move(g, i, actions) {
  const p = g.players[i]
  send(g, i, 'move', { seq: p.seq + 1, life: p.life, yaw: 0, pitch: 0, ...actions })
}
function ready(g) {
  g.players.forEach((_, i) => send(g, i, 'ready'))
}
function setup(count = 3, map = 'flare') {
  const g = new Game(map, count / 2, 'infected')
  g.random = () => 0
  for (let i = 0; i < count; i++) g.connect(i)
  ready(g)
  return g
}
function live(...args) {
  const g = setup(...args)
  advance(g, 600)
  assert.equal(g.phase, 'live')
  return g
}
const place = (p, z, x = 0) => Object.assign(p, { x, y: 0, z })

test('only an empty lobby host can switch to Infected, retaining regular room preferences', () => {
  const g = new Game('vault', 2)
  g.connect(0)
  send(g, 0, 'settings', { values: { goal: 7, seconds: 70, grenades: false } })
  send(g, 0, 'appearance', { style: 'Spas' })
  send(g, 1, 'mode', { mode: 'infected' })
  send(g, 0, 'mode', { mode: 'infected', epoch: -2 })
  assert.equal(g.mode, 'elimination')
  send(g, 0, 'mode', { mode: 'infected' })
  assert.equal(g.mode, 'infected')
  assert.equal(g.armorSpot, null)
  send(g, 0, 'map', { map: 'flare' })
  assert.equal(g.map, 'flare')
  assert.equal(g.mode, 'infected')
  send(g, 0, 'practice', { mode: 'moving' })
  assert.equal(g.practice, null)
  assert.equal(g.config.goal, 1)
  assert.equal(g.state().next.seconds, 150)
  send(g, 0, 'settings', { values: { seconds: 40 } })
  send(g, 0, 'mode', { mode: 'flag' })
  assert.equal(g.mode, 'flag')
  assert.equal(g.config.goal, 7)
  assert.equal(g.config.seconds, 70)
  assert.equal(g.appearance[0].style, 'Spas')
  assert.equal(g.infection, null)
  g.connect(1)
  send(g, 0, 'mode', { mode: 'infected' })
  assert.equal(g.mode, 'flag')
  assert.equal(new Game('vault', 1.5).players.length, 2)
})

test('outbreak allows ten seconds of free movement before selecting one random infected, with no early damage', () => {
  for (let n = 2; n <= 8; n++) {
    const g = setup(n)
    assert.equal(g.players.length, n)
    assert.equal(g.state().left, 10)
    assert.equal(g.infection.zero, -1)
    const z = g.players[0].z
    g.random = () => 0.99999
    for (let i = 0; i < 24; i++) {
      move(g, 0, { k: 1, fire: true, knife: true, swing: true, throwKnife: true, throwSlot: 1 })
      g.tick()
    }
    assert(g.players[0].z < z)
    assert(!g.players[0].knife)
    assert.equal(g.players[0].shot, 0)
    assert.equal(g.effects.length, 0)
    advance(g, 575)
    assert(g.players.every((p) => !p.infected))
    move(g, n - 1, { fire: true, swing: true })
    g.tick()
    assert.equal(g.infection.zero, n - 1)
    assert.equal(g.players.filter((p) => p.infected).length, 1)
    assert.equal(g.state().left, 150)
    assert(g.players[n - 1].knife && g.players[n - 1].throwKnife)
    assert.equal(g.players[n - 1].swing, 0)
    assert.equal(g.queues[n - 1].length, 0)
  }
})

test('shared kit rejects loadout edits, early attack, infected guns and survivor knife spoofing', () => {
  const g = setup()
  send(g, 1, 'appearance', { style: 'Spas', suppressed: true })
  send(g, 1, 'utilities', { picks: ['molotov', 'molotov'] })
  send(g, 0, 'settings', { values: { seconds: 30, knifeBoost: 0 } })
  assert(g.appearance.every((a) => a.style === 'Ember' && !a.suppressed))
  advance(g, 600)
  const [a, b] = g.players
  assert.deepEqual(b.utilities, ['smoke', 'flash'])
  assert.deepEqual(a.utilities, [])
  for (let i = 0; i < 40; i++) {
    move(g, 0, { k: 1, fire: true, sidearm: true, karambit: true, throwSlot: 0 })
    move(g, 1, { k: 1, knife: true, swing: true, throwKnife: true, insert: true })
    g.tick()
  }
  assert(a.knife && !a.sidearm && !a.karambit && !a.shot)
  assert(!b.knife && !b.swing && !b.insert)
  assert(Math.abs(a.vz) > 1.3 * Math.abs(b.vz))
  assert.equal(g.infection.knives.length, 0)
  assert.equal(g.effects.length, 0)
  move(g, 1, { throwSlot: 0 })
  g.tick()
  assert.equal(g.effects[0].kind, 'smoke')
})

test('a lethal swipe converts exactly once, grants wave points and extra time, then a new life', () => {
  const g = live()
  const [a, b, c] = g.players
  place(a, 19)
  place(b, 17.5)
  move(g, 0, { swing: true })
  advance(g, strikeTick)
  assert.equal(b.hp, 100)
  g.tick()
  assert.equal(b.hp, 0)
  assert.equal(b.infected, true)
  assert.equal(b.respawnTicks, 180)
  assert.equal(b.fatal.weapon, 'Knife')
  assert.equal(a.points, 100)
  assert.equal(c.points, 100)
  assert.equal(b.points, 0)
  assert.equal(g.ticks, 180 * 60 - strikeTick - 1)
  advance(g, 179)
  assert.equal(b.respawnTicks, 1)
  move(g, 1, { fire: true })
  g.tick()
  const fresh = g.players[1]
  assert.equal(fresh.hp, 100)
  assert(fresh.knife && fresh.throwKnife && fresh.infected)
  assert.equal(fresh.life, 1)
  assert.equal(c.points, 100)
  move(g, 1, { life: 0, throwKnife: true })
  g.tick()
  assert(fresh.throwKnife)
  place(a, 19, -3)
  place(fresh, 19)
  place(c, 17.5)
  move(g, 1, { swing: true })
  advance(g, strikeTick + 1)
  assert.equal(g.phase, 'match')
  assert.equal(g.winner, 1)
  assert.equal(g.players[1].points, 100)
  assert.deepEqual(g.scores, [0, 1])
  ready(g)
  assert.equal(g.phase, 'countdown')
  assert.equal(g.infection.zero, -1)
  assert(g.players.every((p) => !p.infected && p.points === 0 && p.life === 0))
  assert.deepEqual(g.scores, [0, 0])
})

test('swipes respect facing, range, solid cover, cooldown and a missed throw uses the only blade', () => {
  const g = live(2)
  const [a, b] = g.players
  place(a, 19)
  place(b, 16)
  move(g, 0, { swing: true })
  advance(g, strikeTick + 1)
  assert.equal(b.hp, 100, 'outside melee reach')
  place(b, 18)
  move(g, 0, { swing: true })
  g.tick()
  assert.equal(a.swing, swingTicks - strikeTick - 1)
  advance(g, swingTicks - strikeTick - 1)
  assert.equal(a.swing, 0, 'early input was queued before recovery')
  assert.equal(b.hp, 100)
  move(g, 0, { yaw: Math.PI, swing: true })
  advance(g, strikeTick + 1)
  assert.equal(a.swing, swingTicks - strikeTick)
  assert.equal(b.hp, 100, 'opponent behind attacker')
  advance(g, swingTicks - strikeTick)
  // The central pier lies between two actors within melee range.
  place(a, 3.4, 2.36)
  place(b, 1.92, 2.36)
  move(g, 0, { swing: true })
  advance(g, strikeTick + 1)
  assert.equal(a.swing, swingTicks - strikeTick)
  assert.equal(b.hp, 100, 'solid cover blocked the strike')
  move(g, 0, { throwKnife: true })
  g.tick()
  assert(a.throwKnife && !a.toss, 'a throw cannot skip recovery')
  advance(g, swingTicks - strikeTick - 1)
  place(a, 10)
  place(b, 6)
  move(g, 0, { throwKnife: true })
  advance(g, 30)
  assert.equal(g.infection.knives.length, 0)
  assert.equal(b.hp, 100)
  assert(!a.throwKnife)
  place(a, 19)
  place(b, 15)
  move(g, 0, { throwKnife: true })
  advance(g, 30)
  assert.equal(b.hp, 100)
})

test('thrown knives fly with drop, can be dodged and remain lethal after the thrower falls', () => {
  for (const dodge of [false, true]) {
    const g = live()
    const [a, b] = g.players
    place(a, 19)
    place(b, 14)
    move(g, 0, { throwKnife: true })
    g.tick()
    assert.equal(b.hp, 100)
    assert.equal(a.toss, true)
    assert.equal(g.infection.knives.length, 1)
    assert(g.infection.knives[0].velocity[1] < 0)
    if (dodge) b.x = 1
    g.damage(0, 100)
    advance(g, 11)
    assert.equal(b.infected, !dodge)
    assert.equal(a.points, dodge ? 0 : 100)
    if (!dodge) assert.equal(b.fatal.weapon, 'Throwing knife')
    advance(g, 169)
    assert(g.players[0].throwKnife)
  }
})

test('survivor shots stop at allies, including enemies under normal team parity', () => {
  const g = live()
  const [a, b, c] = g.players
  place(a, 13)
  place(b, 16)
  place(c, 19)
  move(g, 2, { fire: true, pitch: -0.08 })
  g.tick()
  assert.equal(c.impact.blockedBy, 1)
  assert.equal(b.hp, 100)
  assert.equal(a.hp, 100)
  b.x = 1
  advance(g, 25)
  move(g, 2, { fire: true, pitch: -0.08 })
  g.tick()
  assert.equal(c.impact.target, 0)
  assert.equal(a.hp, 66)
})

test('flash checks current roles instead of fixed seat parity', () => {
  const g = live()
  for (let i = 0; i < 3; i++) place(g.players[i], 16, i * 0.6)
  g.effects.push({
    kind: 'flash',
    map: g.map,
    x: 0,
    y: 1.6,
    z: 14,
    owner: 2,
    velocity: [0, 0, 0],
    age: 32,
  })
  advanceUtility(g, () => {})
  const [infected, friend, self] = g.effects[0].exposure
  assert(infected > 0)
  assert.equal(friend, 0)
  assert(self > 0)
})

test('grounded tactical insertion is single-use per life, destructible by a nearby survivor', () => {
  for (const destroy of [true, false]) {
    const g = live()
    const [a, b] = g.players
    place(a, 14)
    move(g, 0, { insert: true })
    g.tick()
    assert.deepEqual(a.insert, { x: 0, y: 0, z: 14 })
    place(a, 18)
    if (destroy) place(b, 13.5)
    move(g, 0, { insert: true })
    g.tick()
    assert.equal(a.insert?.z, destroy ? undefined : 14)
    g.damage(0, 100)
    advance(g, 180)
    const respawn = g.players[0]
    assert.equal(respawn.insert, null)
    assert.equal(respawn.insertUsed, false)
    assert.equal(respawn.z === 14, !destroy)
  }
})

test('last survivor sweep snapshots a position for two seconds and timeout awards the survivors', () => {
  const g = live(2)
  advance(g, 599)
  assert.equal(g.infection.radar, null)
  g.tick()
  const p = g.players[1],
    z = p.z
  p.z += 1
  advance(g, 119)
  assert.equal(g.infection.radar.z, z)
  g.tick()
  assert.equal(g.infection.radar, null)
  advance(g, 480)
  assert.equal(g.infection.radar.z, p.z)
  advance(g, g.ticks)
  assert.equal(g.winner, 0)
  assert.equal(g.phase, 'match')
  assert.equal(g.infection.radar, null)
})

test('simultaneous melee and survivor fire still converts the last survivor', () => {
  const g = live(2)
  const [a, b] = g.players
  place(a, 19)
  place(b, 17.5)
  a.hp = 5
  move(g, 0, { swing: true })
  advance(g, strikeTick)
  move(g, 1, { fire: true, yaw: Math.PI, pitch: -0.2 })
  g.tick()
  assert.equal(a.hp, 0)
  assert.equal(b.hp, 0)
  assert.deepEqual(
    g.players.map((p) => p.points),
    [100, 100],
  )
  assert.equal(g.winner, 1)
})

test('safe starts and a fresh outbreak after disconnect work on every map', () => {
  for (const map of Object.keys(maps)) {
    const g = live(8, map)
    g.damage(0, 100)
    advance(g, 180)
    const p = g.players[0]
    assert.equal(p.hp, 100)
    assert(
      g.players.slice(1).every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 1.2),
      map,
    )
    g.disconnect(2)
    assert.equal(g.phase, 'paused')
    assert.equal(g.infection.zero, -1)
    g.connect(2)
    assert.equal(g.phase, 'ready')
    ready(g)
    assert.equal(g.phase, 'countdown')
  }
})

test('crowding every spawn margin still gives four simultaneous respawns clear ground', () => {
  const g = live(8)
  for (const [a, b] of [
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]) {
    g.players[a].x = (g.players[a].x + g.players[b].x) / 2
    Object.assign(g.players[b], { hp: 0, infected: true, respawnTicks: 1 })
  }
  g.tick()
  for (const p of g.players.slice(4)) {
    assert.equal(p.hp, 100)
    for (const q of g.players) if (q !== p) assert(Math.hypot(q.x - p.x, q.z - p.z) > 0.85)
  }
})
