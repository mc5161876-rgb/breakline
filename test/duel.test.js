import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { direction, trace } from '../public/arena.js'
import {
  cycleTicks,
  reloadActionTicks,
  reloadTicks,
  shotDirection,
  shotTicks,
  stepPlayer,
} from '../public/duel.js'

function match(settings = {}, style) {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  g.input(0, { type: 'settings', values: settings })
  if (style) g.input(0, { type: 'appearance', style })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  while (g.phase === 'countdown') g.tick()
  return g
}
function step(g, k = 0, fire = false, pitch = 0, knife = false) {
  g.input(0, {
    type: 'move',
    seq: g.players[0].seq + 1,
    epoch: g.epoch,
    yaw: 0,
    pitch,
    k,
    knife,
    fire,
    // Forged client state must never set the rules.
    ammo: 999,
    reload: 0,
    bloom: 0,
  })
  g.tick()
}
function reload(g, epoch = g.epoch) {
  g.input(0, { type: 'reload', epoch })
}

test('running affects the hit result, then six stationary steps return the exact center ray', () => {
  const g = match()
  const [p, other] = g.players
  Object.assign(p, { x: -6, z: 11 })
  Object.assign(other, { x: -6, z: 2 })
  g.random = () => 0.999
  for (let i = 0; i < 6; i++) step(g, 1)
  assert.equal(p.bloom, 10)
  assert.ok(trace({ ...p, pitch: -0.04 }, other).hit)
  step(g, 1, true, -0.04)
  assert.equal(p.impact.hit, false)
  assert.equal(other.hp, 100)
  assert.equal(p.ammo, 24)
  for (let i = 0; i < 5; i++) step(g)
  assert.ok(p.bloom > 0)
  step(g)
  assert.equal(p.bloom, 0)
  while (g.cool[0]) g.tick()
  g.random = () => assert.fail('a settled shot must be exact')
  step(g, 0, true, -0.04)
  assert.ok(p.impact.hit)
  assert.equal(p.impact.headshot, false)
  assert.equal(other.hp, 66)
})

test('motion penalizes the first step, caps diagonals, widens on jumps and recovers on landing', () => {
  const g = match()
  const p = g.players[0]
  step(g, 8)
  assert.ok(p.bloom >= 4)
  for (let i = 0; i < 5; i++) step(g, 9)
  assert.equal(p.bloom, 10)
  step(g, 16)
  assert.equal(p.bloom, 15)
  for (let i = 0; i < 45; i++) g.tick()
  assert.equal(p.bloom, 0)
  assert.ok(p.on)
  p.x = -13.68
  for (let i = 0; i < 10; i++) step(g, 4)
  assert.equal(p.bloom, 0)
})

test('spread stays in the indicated circle including steep pitch and arbitrary yaw', () => {
  for (const pitch of [-1.5, 0, 1.5]) {
    const p = { yaw: 3.45, pitch, bloom: 13.5 }
    const f = direction(p)
    for (const r of [0, 0.1, 0.5, 0.999]) {
      const d = shotDirection(p, () => r)
      const dot = d.reduce((sum, v, i) => sum + v * f[i], 0)
      const slope = Math.tan((p.bloom * Math.PI) / 180)
      assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-12)
      assert.ok(Math.abs(dot - 1 / Math.sqrt(1 + r * slope ** 2)) < 1e-12)
    }
  }
})

test('reload preserves movement, ignores repeats and appearance changes, then resumes held input', () => {
  const g = match()
  const p = g.players[0]
  reload(g)
  assert.equal(p.reload, 0)
  step(g, 0, true)
  reload(g, g.epoch - 1)
  assert.equal(p.reload, 0)
  reload(g)
  const ticks = reloadTicks(g.config)
  assert.equal(ticks, 117)
  const x = p.x
  for (let i = 1; i < ticks; i++) {
    step(g, 8, true)
    reload(g)
    g.input(0, { type: 'appearance', style: 'Ember' })
    assert.equal(p.reload, ticks - i)
    assert.equal(p.ammo, 24)
    assert.equal(p.shot, 1)
  }
  assert.ok(p.x > x)
  step(g, 0, true)
  assert.equal(p.reload, 0)
  assert.equal(p.shot, 2)
  assert.equal(p.ammo, 24)
})

test('automatic reload, host-only settings, round boundaries and reconnects', () => {
  const g = match({ capacity: 3, reloadMs: 500, bloom: 0 })
  const p = g.players[0]
  for (let i = 0; i < 1 + 2 * shotTicks(g.config); i++) step(g, 8, true)
  assert.equal(p.shot, 3)
  assert.equal(p.ammo, 0)
  const duration = 30 + reloadActionTicks('Delta')
  assert.equal(p.reload, duration)
  assert.equal(p.bloom, 0)
  g.input(1, { type: 'settings', values: { capacity: 21 } })
  assert.equal(g.next.capacity, 3)
  g.input(0, { type: 'settings', values: { capacity: 99, reloadMs: 0, bloom: 40, settle: 0 } })
  assert.equal(g.config.capacity, 3)
  for (let i = 0; i < duration; i++) g.tick()
  assert.equal(p.ammo, 3)
  assert.equal(p.reload, 0)
  step(g, 0, true)
  reload(g)
  g.disconnect(1)
  g.connect(1)
  assert.equal(g.players[0].ammo, 30)
  assert.equal(g.players[1].ammo, 30)
  assert.equal(g.players[0].reload, 0)
  assert.equal(g.config.reloadMs, 500)
  assert.equal(g.config.bloom, 20)
  assert.equal(g.config.settle, 50)
})

test('only an empty magazine adds a charging stroke, and firing waits for it to finish', () => {
  const styles = ['Ember', 'Delta', 'Swift', 'Surge', 'Ridge', 'Quarry', 'Tempest', 'Deagle']
  for (const style of styles) {
    for (const empty of [false, true]) {
      const g = match()
      // Cover the two special weapons without changing the public primary picker.
      g.appearance[0] = { style }
      const p = g.players[0]
      p.ammo = 1
      if (empty) step(g, 0, true, -1.2)
      else reload(g)
      assert.equal(p.reloadStartAmmo, empty ? 0 : 1, style)
      const base = style === 'Deagle' ? 129 : 117
      const extra = reloadActionTicks(style)
      assert.equal(extra > 0, style !== 'Deagle', style)
      const duration = base + (empty ? extra : 0)
      assert.deepEqual([p.reload, p.reloadTotal], [duration, duration], style)
      for (let i = 0; i < duration - 2; i++) g.tick()
      step(g, 0, true, -1.2)
      assert.equal(p.reload, 1, style)
      assert.equal(p.ammo, empty ? 0 : 1, style)
      assert.equal(p.shot, empty ? 1 : 0, style)
      step(g)
      assert.equal(p.reload, 0, style)
      assert.equal(p.reloadStartAmmo, undefined, style)
      step(g, 0, true, -1.2)
      assert.equal(p.shot, empty ? 2 : 1, style)
    }
  }
})

test('partial rifle and sniper reloads keep the base timer through switches and repeated input', () => {
  for (const style of ['Ember', 'Delta', 'Ridge', 'Quarry']) {
    const g = new Game()
    g.connect(0)
    const p = g.players[0]
    const sniper = style === 'Ridge' || style === 'Quarry'
    const expected = 117
    g.input(0, { type: 'appearance', style, suppressed: true })
    step(g, 0, true)
    reload(g)
    assert.equal(p.reload, expected)
    assert.equal(p.reloadTotal, expected)
    g.input(0, { type: 'appearance', style: sniper ? 'Ember' : 'Quarry' })
    reload(g)
    for (let tick = 1; tick < expected; tick++) {
      step(g, 0, true)
      assert.equal(p.reloadTotal, expected)
      assert.equal(p.reload, expected - tick)
      assert.equal(p.shot, 1)
    }
    step(g)
    assert.equal(p.ammo, sniper ? 25 : 5)
    assert.equal(p.stowed, sniper ? 5 : 25)
    assert.equal(p.reloadTotal, 0)
    step(g, 0, true)
    assert.equal(p.shot, 2)
  }
})

test('automatic reload and warmup preview honor custom base timing on either seat', () => {
  const g = new Game()
  g.connect(0)
  g.input(0, { type: 'settings', values: { reloadMs: 1000, capacity: 3 } })
  g.input(0, { type: 'appearance', style: 'Ridge' })
  reload(g)
  assert.equal(g.players[0].reloadTotal, 60)
  g.connect(1)
  assert.equal(g.players[0].reloadTotal, 0)
  g.input(1, { type: 'appearance', style: 'Quarry' })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  while (g.phase === 'countdown') g.tick()
  for (let seq = 1; seq <= 4 * cycleTicks + 1; seq++) {
    g.input(1, {
      type: 'move',
      epoch: g.epoch,
      seq,
      yaw: Math.PI,
      pitch: 0,
      fire: (seq - 1) % cycleTicks === 0,
    })
    g.tick()
  }
  assert.equal(g.players[1].reloadTotal, 60 + reloadActionTicks('Quarry'))
  assert.equal(g.players[1].ammo, 0)
  assert.equal(g.players[0].reload, 0)
})

test('knife motion is predicted per input, capped on diagonals and removed immediately on return', () => {
  const g = match()
  const [p, guest] = g.players
  const predicted = { ...p }
  for (let i = 0; i < 24; i++) {
    step(g, 9, true, 0, true)
    stepPlayer(predicted, 9, g.config, true)
    for (const key of ['x', 'z', 'vx', 'vz', 'gait', 'knife', 'bloom'])
      assert.equal(predicted[key], p[key])
  }
  assert.ok(Math.abs(Math.hypot(p.vx, p.vz) - 6.72) < 0.001)
  assert.equal(p.shot, 0)
  assert.equal(guest.knife, false)
  step(g, 25, false, 0, true)
  assert.equal(p.on, false)
  step(g, 9)
  assert.ok(Math.hypot(p.vx, p.vz) <= g.config.speed + 1e-9)
  assert.equal(p.knife, false)
  assert.equal(p.bloom, 1.5 * g.config.bloom)
})

test('knife blocks new actions, survives idle ticks and leaves running timers intact', () => {
  const g = match()
  const p = g.players[0]
  step(g, 0, true)
  step(g, 0, true, 0, true)
  g.tick()
  assert.equal(p.knife, true)
  reload(g)
  assert.equal(p.reload, 0)
  step(g, 0, true)
  assert.equal(p.shot, 1)
  reload(g)
  const duration = p.reload
  assert.ok(duration > 0)
  for (let i = 0; i < duration - 1; i++) step(g, 0, true, 0, i % 2 === 0)
  assert.equal(p.reload, 1)
  assert.equal(p.shot, 1)
  step(g, 0, true, 0, true)
  assert.equal(p.shot, 1)
  assert.equal(p.ammo, g.config.capacity)
  assert.equal(p.reload, 0)
  step(g, 0, true, 0, 'yes')
  assert.equal(p.knife, false)
  assert.equal(p.shot, 2)
})

test('only the host sets the bonus, applied on round reset with the primary equipped', () => {
  const g = match({ knifeBoost: 75 })
  assert.equal(g.config.knifeBoost, 40)
  g.input(1, { type: 'settings', values: { knifeBoost: 0 } })
  assert.equal(g.next.knifeBoost, 40)
  g.input(0, { type: 'settings', values: { knifeBoost: -1 } })
  assert.equal(g.config.knifeBoost, 40)
  step(g, 1, false, 0, true)
  assert.equal(g.players[0].knife, true)
  g.finish(0)
  while (g.phase !== 'live') g.tick()
  assert.equal(g.config.knifeBoost, 0)
  assert.equal(g.players[0].knife, false)
  for (let i = 0; i < 24; i++) step(g, 8, false, 0, true)
  assert.ok(Math.abs(g.players[0].vx - g.config.speed) < 0.001)
})

test('both snipers need a new press after cycling, after reload and across missing inputs', () => {
  for (const style of ['Ridge', 'Quarry']) {
    const g = match({ capacity: 8 }, style)
    const p = g.players[0]
    g.input(0, { type: 'appearance', style })
    assert.equal(p.ammo, 5)
    step(g, 0, true)
    assert.equal(p.cycle, 60)
    for (let i = 0; i < 80; i++) i % 3 ? step(g, 0, true) : g.tick()
    assert.equal(p.shot, 1)
    assert.equal(p.cycle, 0)
    for (let n = 2; n <= 5; n++) {
      step(g)
      while (p.cycle) step(g)
      step(g, 0, true)
      assert.equal(p.ammo, 5 - n)
      assert.equal(p.shot, n)
    }
    assert.equal(p.cycle, 0)
    const duration = reloadTicks(g.config, style, true)
    assert.equal(p.reload, duration)
    for (let i = 0; i < duration + 12; i++) step(g, 0, true)
    assert.equal(p.shot, 5)
    assert.equal(p.ammo, 5)
    step(g)
    step(g, 0, true)
    assert.equal(p.ammo, 4)
    g.input(0, { type: 'appearance', style: 'Delta' })
    assert.equal(p.ammo, 4)
    assert.equal(g.appearance[0].style, style)
    g.input(0, { type: 'appearance', style: 'Quarry' })
    assert.equal(p.ammo, 4)
    step(g)
    step(g, 0, true)
    assert.equal(p.shot, 6)
  }
})

test('Delta opens higher and cycles faster, Ember climbs further and both recover fully', () => {
  const results = ['Ember', 'Delta'].map((style) => {
    const g = match({}, style)
    const p = g.players[0]
    assert.equal(p.ammo, 25)
    const first = shotDirection(p)
    step(g, 0, true)
    const interval = g.cool[0]
    const rise = p.recoil
    assert.ok(shotDirection(p)[1] > first[1])
    for (let i = 1; i < 60; i++) step(g, 0, true)
    assert.ok(p.recoil > 3 * rise && p.recoil <= 0.15)
    assert.equal(p.ammo, 25 - p.shot)
    const peak = p.recoil
    for (let i = 0; i < 60; i++) step(g)
    assert.equal(p.recoil, 0)
    assert.deepEqual(shotDirection(p), first)
    return { interval, rise, peak, shot: p.shot }
  })
  const [ember, delta] = results
  assert.equal(ember.interval, 6)
  assert.equal(delta.interval, 5)
  assert.ok(delta.rise > ember.rise && ember.peak > delta.peak && delta.shot > ember.shot)
})

test('practice stays in warmup, respawns, moves and yields the empty seat to a friend', () => {
  for (const i of [0, 1]) {
    const g = new Game()
    g.connect(i)
    const practice = (mode) => g.input(i, { type: 'practice', mode, epoch: g.epoch })
    practice('still')
    const p = g.players[i]
    g.input(i, { type: 'move', epoch: g.epoch, seq: 1, yaw: p.yaw, pitch: 0, fire: true })
    g.tick()
    assert.equal(g.practice.hits, 1)
    assert.equal(g.practice.downs, 1)
    assert.equal(g.practice.target.hp, 0)
    assert.equal(g.players[1 - i].hp, 100)
    assert.deepEqual(g.scores, [0, 0])
    for (let t = 0; t < 60; t++) g.tick()
    assert.equal(g.practice.target.hp, 100)
    practice('moving')
    const x = g.practice.target.x
    for (let t = 0; t < 30; t++) g.tick()
    assert.ok(g.practice.target.x > x + 0.9)
    assert.equal(g.phase, 'warmup')
    g.connect(1 - i)
    assert.equal(g.phase, 'ready')
    assert.equal(g.practice, null)
    practice('moving')
    assert.equal(g.practice, null)
  }
})
