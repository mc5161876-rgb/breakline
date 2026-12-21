import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { eye } from '../public/arena.js'
import { damageFor, shotBloom } from '../public/balance.js'

function weaponMatch(style, live = false) {
  const g = new Game('spillway')
  g.connect(0)
  const equip = (style) => g.input(0, { type: 'appearance', style, suppressed: true })
  equip(style)
  if (live) {
    g.connect(1)
    for (const i of [0, 1]) g.input(i, { type: 'ready' })
    while (g.phase === 'countdown') g.tick()
    assert.equal(g.phase, 'live')
  } else g.input(0, { type: 'practice', epoch: g.epoch, mode: 'still' })
  const p = g.players[0]
  const move = (input = {}) => {
    g.input(0, { type: 'move', epoch: g.epoch, seq: p.seq + 1, yaw: 0, pitch: 0, ...input })
    g.tick()
  }
  const advance = (n) => {
    for (let i = 0; i < n; i++) g.tick()
  }
  return { g, p, move, advance, equip }
}

test('Lever and Belt use one unsuppressed ray in practice and live matches', () => {
  for (const [style, damage] of [
    ['Lever', 68],
    ['Belt', 26],
  ]) {
    assert.equal(shotBloom(style), 0)
    assert.equal(damageFor(style, 100, 10, true), damage)
    for (const live of [false, true])
      for (const head of [false, true]) {
        const { g, p, move } = weaponMatch(style, live)
        const target = live ? g.players[1] : g.practice.target
        Object.assign(p, { x: -7.6, y: 0, z: 1.5 })
        Object.assign(target, { x: -7.6, y: 0, z: -1.5 })
        move({ fire: true, pitch: head ? 0 : Math.atan2(1.15 - eye, 3) })
        assert.equal(p.lastStyle, style)
        assert.equal(p.lastSuppressed, false)
        assert.equal(p.impact.pellets, undefined)
        assert.equal(target.hp, head ? 0 : 100 - damage)
        if (!live) assert.equal(g.practice.lastHit.damage, head ? 100 : damage)
      }
  }
})

test('Lever cycles once per press and a fresh shot interrupts individual inserts', () => {
  const { p, move, advance } = weaponMatch('Lever')
  assert.equal(p.ammo, 8)
  move({ fire: true })
  assert.deepEqual([p.ammo, p.cycle], [7, 33])
  advance(32)
  move({ fire: true })
  assert.deepEqual([p.ammo, p.cycle, p.recoil], [7, 0, 0])
  move()
  move({ fire: true })
  move({ reload: true })
  advance(32)
  assert.deepEqual([p.ammo, p.reload], [6, 45])
  advance(45)
  assert.deepEqual([p.ammo, p.reload], [7, 36])
  move({ fire: true })
  assert.deepEqual([p.ammo, p.reload, p.cycle], [6, 0, 33])
})

test('Lever refills from empty after cycling and stowing stops the next round', () => {
  const { p, move, advance } = weaponMatch('Lever')
  p.ammo = 1
  move({ fire: true })
  advance(33)
  assert.deepEqual([p.ammo, p.reload], [0, 45])
  advance(45)
  move({ sidearm: true })
  advance(60)
  assert.deepEqual([p.ammo, p.reload], [1, 0])
  move({ reload: true })
  advance(45 + 6 * 36)
  assert.deepEqual([p.ammo, p.reload], [8, 0])
})

test('Belt fires a repeatable 75-shot sweep at five ticks per shot, then takes 6.3 s to reload from empty', () => {
  function run() {
    const { g, p, move, advance } = weaponMatch('Belt')
    g.input(0, { type: 'settings', values: { capacity: 3, reloadMs: 500, delay: 500 } })
    const yaw = []
    assert.equal(p.ammo, 75)
    for (let t = 0; t <= 370; t++) {
      move({ fire: true })
      assert.equal(p.shot, 1 + Math.floor(t / 5))
      if (t % 5 === 0) yaw.push(p.recoilYaw)
    }
    assert.ok(Math.min(...yaw) < -0.04 && Math.max(...yaw) > 0.04)
    assert.deepEqual([p.ammo, p.reload], [0, 378])
    advance(377)
    assert.deepEqual([p.ammo, p.reload, p.recoil, p.recoilYaw], [0, 1, 0, 0])
    move()
    assert.deepEqual([p.ammo, p.reload], [75, 0])
    return yaw
  }
  assert.deepEqual(run(), run())
})

test('Lever takes 4.95 s for eight inserts after the final shot cycle', () => {
  const { p, move, advance } = weaponMatch('Lever')
  p.ammo = 1
  move({ fire: true })
  advance(33 + 44)
  assert.deepEqual([p.ammo, p.reload], [0, 1])
  advance(1 + 7 * 36 - 1)
  assert.deepEqual([p.ammo, p.reload], [7, 1])
  advance(1)
  assert.deepEqual([p.ammo, p.reload], [8, 0])
})

test('Keeping one LMG round skips the final charging motion', () => {
  const { p, move, advance } = weaponMatch('Belt')
  p.ammo = 1
  move({ reload: true })
  advance(329)
  assert.deepEqual([p.ammo, p.reload], [1, 1])
  advance(1)
  assert.deepEqual([p.ammo, p.reload], [75, 0])
})

test('primary swaps preserve primary counters and the previous shot cooldown', () => {
  const { p, move, advance, equip } = weaponMatch('Lever')
  move({ fire: true })
  equip('Belt')
  move({ fire: true })
  assert.equal(p.ammo, 75)
  advance(32)
  move({ fire: true })
  move({ reload: true })
  assert.deepEqual([p.ammo, p.reload], [74, 330])
  for (const [style, count] of [
    ['Ridge', 5],
    ['Spas', 8],
    ['Lever', 7],
    ['Delta', 25],
    ['Belt', 74],
  ]) {
    equip(style)
    assert.deepEqual([p.ammo, p.reload], [count, 0])
  }
  advance(378)
  assert.equal(p.ammo, 74)
})

test('an interrupted empty box needs a full reload when the Belt returns', () => {
  const { p, move, advance, equip } = weaponMatch('Belt')
  p.ammo = 1
  move({ fire: true })
  advance(120)
  equip('Lever')
  advance(120)
  equip('Belt')
  move()
  assert.deepEqual([p.ammo, p.reload], [0, 378])
  advance(378)
  assert.deepEqual([p.ammo, p.reload], [75, 0])
})
