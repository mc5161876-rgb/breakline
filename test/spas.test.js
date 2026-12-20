import assert from 'node:assert/strict'
import test from 'node:test'
import { shotgunSpread } from './shotgun-bench.js'
import { Game } from '../game.js'
import { Hunt } from '../hunt.js'
import { eye } from '../public/arena.js'
import { damageFor, shotBloom, spasSpread } from '../public/balance.js'
import {
  equipped,
  reloadActionTicks,
  reloadTicks,
  shotTicks,
  spasCapacity,
  spasCycleTicks,
  spasDirections,
  spasPellets,
  spasShellTicks,
} from '../public/duel.js'
import { gearName, primaryChoices, primaryId } from '../public/gear-names.js'

function advance(g, ticks) {
  for (let i = 0; i < ticks; i++) g.tick()
}
function select(g, style) {
  g.input(0, { type: 'appearance', style, suppressed: true })
}
function move(g, input = {}) {
  const p = g.players[0]
  g.input(0, {
    type: 'move',
    seq: p.seq + 1,
    epoch: g.epoch,
    yaw: 0,
    pitch: -0.16,
    ...input,
  })
  g.tick()
}
function game(size = 0) {
  const g = new Game('spillway', size)
  g.random = () => 0.45
  g.connect(0)
  select(g, 'Spas')
  if (size) {
    for (let i = 1; i < size * 2; i++) g.connect(i)
    for (let i = 0; i < size * 2; i++) g.input(i, { type: 'ready' })
    advance(g, g.ticks)
    assert.equal(g.phase, 'live')
  }
  return g
}
function lineup(g, distance = 3, x = -7.6) {
  const [p, q] = g.players
  Object.assign(p, { x, y: 0, z: distance / 2 })
  Object.assign(q, { x, y: 0, z: -distance / 2 })
  return { fire: true, pitch: Math.atan2(1.15 - eye, distance) }
}
function marks(p) {
  return [p.impact, ...p.impact.pellets]
}

test('SPAS-12 is the seventh primary, fixed capacity, unsuppressed and aimed independently of rifle rules', () => {
  const g = game()
  assert.equal(primaryChoices[6], 'Spas')
  assert.equal(gearName('Spas'), 'SPAS-12')
  for (const id of ['spas', 'SPAS-12', 'spas12']) assert.equal(primaryId(id), 'Spas')
  assert.deepEqual(g.appearance[0], { style: 'Spas', suppressed: false })
  g.input(0, { type: 'settings', values: { capacity: 3, reloadMs: 3500, delay: 500 } })
  assert.equal(g.players[0].ammo, 8)
  assert.equal(reloadTicks(g.config, 'Spas'), 38)
  assert.equal(shotTicks(g.config, 'Spas'), 48)
  assert.equal(shotBloom('Spas', true), spasSpread)
  assert.ok(shotBloom('Spas', false, 10) > 10)
  const center = [0, 0, -1]
  const rays = spasDirections(center, () => 0.2)
  assert.deepEqual(rays[0], center)
  assert.equal(rays.length, spasPellets)
  assert.equal(new Set(rays.map(String)).size, spasPellets)
  for (const ray of rays) {
    assert.ok(Math.abs(Math.hypot(...ray) - 1) < 1e-8)
    assert.ok((Math.acos(-ray[2]) * 180) / Math.PI <= spasSpread)
  }
})

test('each pump accepts one tap, retains the trigger edge and clears extra marks after five snapshots', () => {
  const g = game()
  const p = g.players[0]
  move(g, { fire: true })
  assert.equal(p.ammo, spasCapacity - 1)
  assert.equal(p.lastSuppressed, false)
  assert.equal(p.cycle, spasCycleTicks)
  assert.ok(p.recoil > 0.07)
  assert.equal(marks(p).length, spasPellets)
  assert.ok(JSON.stringify(p.impact).length < 1200)
  move(g)
  move(g, { fire: true })
  advance(g, spasCycleTicks)
  move(g, { fire: true })
  assert.equal(p.shot, 1)
  assert.equal(p.cycle, 0)
  assert.equal(p.recoil, 0)
  assert.equal(p.impact.pellets, undefined)
  move(g)
  move(g, { fire: true })
  assert.equal(p.shot, 2)
  assert.equal(p.ammo, spasCapacity - 2)
})

test('reload can queue during pump, inserts one shell at a time and a fresh press cancels it', () => {
  const g = game()
  const p = g.players[0]
  move(g, { reload: true })
  assert.equal(p.reload, 0)
  move(g, { fire: true })
  advance(g, spasCycleTicks - 1)
  move(g)
  move(g, { fire: true })
  move(g, { reload: true })
  advance(g, spasCycleTicks - 2)
  assert.deepEqual([p.cycle, p.reload], [1, 0])
  g.tick()
  assert.equal(p.reload, spasShellTicks)
  advance(g, spasShellTicks - 1)
  assert.equal(p.ammo, 6)
  g.tick()
  assert.deepEqual([p.ammo, p.reload, p.reloadTotal], [7, spasShellTicks, spasShellTicks])
  move(g, { fire: true })
  assert.deepEqual([p.ammo, p.reload, p.reloadTotal], [6, 0, 0])
  assert.equal(p.shot, 3)
  move(g, { reload: true })
  advance(g, spasCycleTicks + 2 * spasShellTicks)
  assert.deepEqual([p.ammo, p.reload, p.reloadTotal], [8, 0, 0])
})

test('empty tube reloads after the pump, stowing cancels insertion and holding cannot discharge a newly loaded shell', () => {
  const g = game()
  const p = g.players[0]
  p.ammo = 1
  move(g, { fire: true })
  advance(g, spasCycleTicks)
  assert.deepEqual([p.ammo, p.reload], [0, spasShellTicks])
  move(g, { sidearm: true })
  assert.equal(p.reload, 0)
  assert.equal(equipped(p).ammo, 12)
  advance(g, 60)
  assert.equal(p.ammo, 0)
  move(g, { fire: true })
  advance(g, spasShellTicks)
  move(g, { fire: true })
  assert.deepEqual([p.shot, p.ammo], [1, 1])
  move(g)
  move(g, { fire: true })
  assert.deepEqual([p.shot, p.ammo, p.reload], [2, 0, 0])
})

test('an empty SPAS adds one pump after the last insert, a partial refill skips it', () => {
  for (const start of [0, 6]) {
    const g = game()
    const p = g.players[0]
    p.ammo = start
    move(g, { reload: true })
    for (let n = start; n < spasCapacity - 1; n++) {
      assert.equal(p.reloadStartAmmo, start)
      assert.deepEqual([p.ammo, p.reload, p.reloadTotal], [n, spasShellTicks, spasShellTicks])
      advance(g, spasShellTicks)
    }
    const pump = reloadActionTicks('Spas')
    assert.ok(pump > 0)
    const last = spasShellTicks + (start ? 0 : pump)
    assert.deepEqual([p.ammo, p.reload, p.reloadTotal], [7, last, last])
    advance(g, last - 2)
    if (!start) {
      move(g, { fire: true })
      assert.equal(p.shot, 0)
    } else move(g)
    assert.equal(p.reload, 1)
    move(g)
    assert.deepEqual([p.ammo, p.reload, p.reloadTotal], [8, 0, 0])
    assert.equal(p.reloadStartAmmo, undefined)
    move(g, { fire: true })
    assert.equal(p.shot, 1)
  }
})

test('rifle, sniper and shotgun counters stay independent through swaps and interrupted reloads', () => {
  const g = game()
  const p = g.players[0]
  move(g, { fire: true })
  advance(g, spasCycleTicks)
  select(g, 'Ridge')
  assert.equal(p.ammo, 5)
  move(g)
  move(g, { fire: true })
  advance(g, 60)
  select(g, 'Delta')
  assert.equal(p.ammo, g.config.capacity)
  move(g, { fire: true })
  move(g, { reload: true })
  assert.ok(p.reload)
  select(g, 'Spas')
  advance(g, 120)
  assert.equal(p.ammo, 7)
  move(g, { reload: true })
  select(g, 'Quarry')
  advance(g, 120)
  assert.equal(p.ammo, 4)
  select(g, 'Spas')
  assert.equal(p.ammo, 7)
  select(g, 'Swift')
  assert.equal(p.ammo, g.config.capacity - 1)
})

test('a centered close shot is lethal, torso armor absorbs damage and distant pellets stay weak', () => {
  for (const armor of [0, 68]) {
    const g = game(1)
    const [p, q] = g.players
    q.armor = armor
    move(g, lineup(g))
    assert.equal(marks(p).filter((m) => m.hit).length, spasPellets)
    assert.equal(q.hp, Math.max(0, 100 + armor - spasPellets * 15))
    assert.equal(q.armor, 0)
    if (!armor) {
      assert.equal(q.fatal.weapon, 'Spas')
      assert.equal(q.fatal.zone, 'body')
      assert.equal(g.winner, 0)
      advance(g, 10)
      assert.equal(p.impact.pellets, undefined)
    }
  }
  const g = game(1)
  move(g, lineup(g, 24))
  const [p, q] = g.players
  assert.ok(q.hp > 80 && q.hp < 100)
  assert.equal(p.impact.hit, true)
  assert.ok(damageFor('Spas', 100, 24, false, false, true) < 10)
})

test('cover and teammates block every ray, while a nearer opponent absorbs the volley', () => {
  const covered = game(1)
  move(covered, lineup(covered, 6, 0))
  assert.ok(marks(covered.players[0]).every((m) => !m.hit))
  assert.equal(covered.players[1].hp, 100)
  for (const seat of [2, 3]) {
    const g = game(2)
    const aim = lineup(g, 6)
    Object.assign(g.players[seat], { x: -7.6, z: 0, y: 0 })
    move(g, aim)
    assert.equal(g.players[1].hp, 100)
    assert.equal(g.players[seat].hp, seat === 2 ? 100 : 0)
    for (const m of marks(g.players[0])) {
      if (seat === 2) assert.equal(m.blockedBy, 2)
      else assert.equal(m.target, 3)
    }
  }
})

test('practice and Hunt count contacts once per trigger pull', () => {
  const g = game()
  g.input(0, { type: 'practice', epoch: g.epoch, mode: 'still' })
  const aim = lineup(g)
  Object.assign(g.practice.target, { x: -7.6, y: 0, z: -1.5 })
  move(g, aim)
  assert.deepEqual([g.practice.hits, g.practice.downs], [1, 1])
  const report = g.practice.lastHit
  assert.equal(report.landed, 9)
  assert.equal(report.pellets, spasPellets)
  assert.equal(report.damage, 135)
  assert.equal(report.zone, 'body')
  assert.equal(report.distance, Math.round(g.players[0].impact.distance * 10) / 10)
  advance(g, 61)
  assert.equal(g.practice.target.hp, 100)
  assert.equal(g.practice.lastHit, report)
  const hunt = new Hunt('spillway', 'sweep', 'normal')
  hunt.random = () => 0.45
  hunt.connect(0)
  select(hunt, 'Spas')
  hunt.input(0, { type: 'ready', epoch: hunt.epoch })
  advance(hunt, hunt.ticks)
  move(hunt, lineup(hunt))
  const { shots, hits, kills } = hunt.roundStats()
  assert.deepEqual([shots, hits, kills], [1, 1, 1])
})

test('a sidearm can reload independently while shell insertion is paused', () => {
  const g = game()
  const p = g.players[0]
  p.ammo = 4
  move(g, { reload: true })
  move(g, { sidearm: true, fire: true })
  assert.equal(p.reload, 0)
  assert.equal(p.handgunAmmo, 11)
  move(g, { sidearm: true, reload: true })
  assert.equal(p.handgunReload, reloadTicks(g.config, 'Cove'))
  move(g, { reload: true })
  assert.equal(p.reload, spasShellTicks)
  advance(g, reloadTicks(g.config, 'Cove'))
  assert.equal(p.handgunAmmo, 12)
  assert.equal(p.ammo, 7)
})

test('a split pattern scores each pellet once even when the center misses both enemies', () => {
  const g = game(2)
  // This fixture measures raw pellet damage. One defender stands inside
  // the Spillway armor pickup radius before the first shot.
  g.armorSpot = null
  const [p, near, , far] = g.players
  Object.assign(p, { x: 3, y: 0, z: 3 })
  Object.assign(near, { x: 3.4, y: 0, z: -1 })
  Object.assign(far, { x: 2.6, y: 0, z: -3 })
  move(g, { fire: true, pitch: Math.atan2(1.15 - eye, 5) })
  assert.equal(p.impact.target, 1)
  const hits = marks(p).filter((m) => m.hit)
  assert.ok(hits.length < spasPellets)
  assert.ok(near.hp < 100 && far.hp < 100)
  for (const target of [near, far]) {
    const damage = hits
      .filter((m) => m.target === target.seat)
      .reduce((sum, m) => sum + damageFor('Spas', 34, m.distance, false, m.legshot, m.headshot), 0)
    assert.equal(100 - target.hp, damage)
  }
})

test('the SPAS holds doorways, loses its one-shot in the room and cannot two-shot down an alley', () => {
  assert.equal(shotgunSpread(4, 200).one, 1)
  assert.equal(shotgunSpread(5, 200).one, 1)
  assert.equal(shotgunSpread(7, 200).one, 0)
  const edge = shotgunSpread(6, 1000)
  assert.ok(edge.one > 0.2 && edge.one < 0.4)
  assert.equal(shotgunSpread(7, 200).two, 1)
  const room = shotgunSpread(8, 500)
  assert.ok(room.two > 0.6 && room.two < 0.8)
  for (const h of [0.85, 1.1, 1.4, 1.65]) {
    assert.equal(shotgunSpread(10, 200, h).two, 0)
    assert(shotgunSpread(14, 100, h).peak < 30)
  }
  assert.equal(damageFor('Spas', 100, 3.3), 15)
  assert.equal(damageFor('Spas', 100, 10), 5)
  assert.equal(damageFor('Spas', 100, 16), 2)
})
