import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { dt } from '../public/arena.js'
import { utilityRecoveryMs } from '../public/utility.js'

function practice(style = 'Delta') {
  const g = new Game()
  g.connect(0)
  g.input(0, { type: 'settings', values: { grenades: true } })
  g.input(0, { type: 'appearance', style })
  let seq = 0
  const move = (data) => {
    g.input(0, { type: 'move', epoch: g.epoch, seq: ++seq, k: 0, pitch: 0, yaw: 0, ...data })
    g.tick()
  }
  return { g, p: g.players[0], move }
}

test('holding a grenade stops a pending burst, without consuming it or granting knife speed', () => {
  const { g, p, move } = practice('Surge')
  move({ fire: true })
  assert.equal(p.burst, 2)
  const start = p.z
  for (let i = 0; i < 20; i++)
    move({ utilitySlot: 0, knife: true, swing: true, fire: true, reload: true, k: 1 })
  assert.equal(g.state().players[0].utility, 'smoke')
  assert.equal(p.burst, 0)
  assert.equal(p.shot, 1)
  assert.equal(p.reload, 0)
  assert.equal(p.swing, 0)
  assert.equal(p.knife, false)
  assert(start > p.z && start - p.z <= g.config.speed * 20 * dt + 1e-6)
  assert.deepEqual(p.utilities, ['smoke', 'flash'])
  assert.deepEqual(g.effects, [])
  g.tick()
  assert.equal(p.utility, 'smoke')
  move({ utilitySlot: 1 })
  assert.equal(p.utility, 'flash')
  move({ sidearm: true })
  assert.equal(p.utility, null)
  assert.equal(p.sidearm, true)
  assert.equal(p.handgunAmmo, g.players[1].handgunAmmo)
  assert.deepEqual(g.effects, [])
})

test('throw is a single aimed action and blocks gun, knife and second throw through recovery', () => {
  const { g, p, move } = practice()
  const recovery = Math.round(utilityRecoveryMs / (1000 * dt))
  move({ utilitySlot: 0 })
  move({ throwSlot: 0, fire: true, sidearm: true, yaw: Math.PI / 2, pitch: 0.45 })
  assert.equal(p.utility, null)
  assert.equal(g.effects[0].kind, 'smoke')
  assert(g.effects[0].velocity[1] > 4)
  assert(Math.abs(g.effects[0].velocity[2]) < 1e-6)
  for (let i = 1; i < recovery; i++)
    move({ fire: true, knife: i % 2 === 0, swing: true, throwSlot: i === 1 ? 1 : null })
  assert.equal(g.effects.length, 1)
  assert.equal(p.shot, 0)
  assert.equal(p.swing, 0)
  assert.deepEqual(p.utilities, [null, 'flash'])
  move({ fire: true })
  assert.equal(p.shot, 1)
  move({ throwSlot: 0 })
  assert.equal(g.effects.length, 1)
  move({ utilitySlot: 0 })
  assert.equal(p.utility, null)
})

test('slots use the current pack and clear across refreshes, settings and round boundaries', () => {
  const { g, p, move } = practice()
  const picks = ['molotov', 'molotov']
  g.input(0, { type: 'utilities', picks, epoch: g.epoch })
  move({ utilitySlot: 1 })
  assert.equal(p.utility, 'molotov')
  move({ throwSlot: 1 })
  assert.deepEqual(p.utilities, ['molotov', null])
  g.input(0, { type: 'settings', values: { grenades: false } })
  move({ utilitySlot: 0, throwSlot: 0 })
  assert.equal(p.utility, null)
  assert.deepEqual(p.utilities, [])
  assert.deepEqual(g.effects, [])
  g.input(0, { type: 'settings', values: { grenades: true } })
  move({ utilitySlot: '1' })
  assert.equal(p.utility, null)
  move({ utilitySlot: 1 })
  assert.equal(p.utility, 'molotov')
  g.connect(1)
  assert.equal(g.phase, 'ready')
  assert.equal(g.players[0].utility, null)
  assert.deepEqual(g.players[0].utilities, picks)
})

test('practice refills do not bypass the two-effect limit, and a later throw still works', () => {
  const { g, p, move } = practice()
  const picks = ['smoke', 'smoke']
  g.input(0, { type: 'utilities', picks, epoch: g.epoch })
  for (const throwSlot of [0, 1]) {
    move({ throwSlot })
    while (p.throwRecovery) g.tick()
  }
  assert.equal(g.effects.length, 2)
  g.input(0, { type: 'utilities', picks, epoch: g.epoch })
  move({ utilitySlot: 1 })
  move({ throwSlot: 1 })
  assert.deepEqual(p.utilities, picks)
  assert.equal(g.effects.length, 2)
  for (let i = 0; i < 600 && g.effects.length === 2; i++) g.tick()
  assert.equal(g.effects.length, 1)
  move({ throwSlot: 1 })
  assert.deepEqual(p.utilities, ['smoke', null])
  assert.equal(g.effects.length, 2)
})
