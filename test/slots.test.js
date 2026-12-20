import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { bindings, storageKey, wheelCode } from '../public/bindings.js'
import { cycleTicks, equipped, reloadTicks, shotTicks } from '../public/duel.js'

const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => saved.get(k), setItem: (k, v) => saved.set(k, v) },
})

test('number keys select slots and wheel directions select opposite cycling actions', () => {
  saved.clear()
  const b = bindings()
  assert.equal(b.action('Digit1'), 'primary')
  assert.equal(b.action('Digit2'), 'handgun')
  assert.equal(b.action('Digit3'), 'knife')
  assert.equal(b.action('Digit6'), 'karambit')
  assert.equal(b.action(wheelCode({ deltaY: 1 })), 'nextSlot')
  assert.equal(b.action(wheelCode({ deltaY: -1 })), 'prevSlot')
})

test('upgrading the old gear layout preserves alternate wheel actions across a save', () => {
  const old = {
    ember: ['Digit1', null],
    delta: ['Digit2', null],
    ridge: ['Digit3', null],
    quarry: ['Digit4', null],
    knife: ['Digit5', null],
    karambit: ['Digit6', null],
    jump: ['Space', 'WheelDown'],
    inspect: ['KeyI', 'WheelUp'],
  }
  saved.set(storageKey, JSON.stringify(old))
  const b = bindings()
  assert.deepEqual(b.slots('nextSlot'), [null, null])
  assert.deepEqual(b.slots('prevSlot'), [null, null])
  assert.ok(b.assign('primary', 1, 'Mouse3'))
  const restored = bindings()
  assert.deepEqual(restored.slots('jump'), old.jump)
  assert.deepEqual(restored.slots('inspect'), old.inspect)
  assert.deepEqual(restored.slots('primary'), ['Digit1', 'Mouse3'])
  assert.equal(restored.action('Digit2'), 'handgun')
  assert.equal(restored.action('Digit3'), 'knife')
  assert.equal(restored.action('Digit6'), 'karambit')
})

test('old default knife key upgrades to 3 even with a custom wheel alternate', () => {
  saved.set(storageKey, JSON.stringify({ ember: ['Digit1', null], knife: ['Digit5', 'WheelUp'] }))
  const b = bindings()
  assert.deepEqual(b.slots('knife'), ['Digit3', 'WheelUp'])
  assert.equal(b.action('WheelUp'), 'knife')
  assert.equal(b.action('WheelDown'), 'nextSlot')
})

function advance(g, ticks) {
  for (let i = 0; i < ticks; i++) g.tick()
}

function match() {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  g.input(0, { type: 'settings', values: { capacity: 8, damage: 99, reloadMs: 500 } })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  g.input(0, { type: 'appearance', style: 'Ridge' })
  g.input(1, { type: 'appearance', style: 'Ember' })
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  return g
}

function move(g, i, input) {
  const p = g.players[i]
  g.input(i, { type: 'move', epoch: g.epoch, seq: p.seq + 1, yaw: p.yaw, pitch: -0.12, ...input })
  g.tick()
}

for (const i of [0, 1]) {
  test('seat ' + i + ' can score with four 25 HP Cove hits and change primary next round', () => {
    const g = match()
    const epoch = g.epoch
    const p = g.players[i]
    const other = g.players[1 - i]
    g.players.forEach((player, seat) => Object.assign(player, { x: 0, z: seat ? 3 : 6 }))
    move(g, 1 - i, { knife: true, karambit: true })
    for (let n = 1; n <= 4; n++) {
      move(g, i, { sidearm: true, fire: true, damage: 100, handgunAmmo: 99 })
      assert.equal(p.lastStyle, 'Cove')
      assert.equal(p.impact.hit, true)
      assert.equal(p.impact.headshot, false)
      assert.equal(other.hp, 100 - 25 * n)
      assert.equal(other.karambit, true)
      assert.equal(other.handgunAmmo, 12)
      assert.equal(p.handgunAmmo, 12 - n)
      assert.equal(p.ammo, i ? 8 : 5)
      if (n === 4) break
      advance(g, shotTicks(g.config, 'Cove'))
      move(g, i, { sidearm: true, fire: true })
      assert.equal(p.shot, n, 'holding through missing inputs cannot repeat a shot')
      move(g, i, { sidearm: true })
    }
    assert.equal(g.phase, 'result')
    assert.equal(g.winner, i)
    assert.equal(g.scores[i], 1)
    advance(g, g.ticks)
    assert.equal(g.phase, 'countdown')
    assert.equal(g.round, 2)
    g.input(0, { type: 'appearance', style: 'Delta' })
    g.input(1, { type: 'appearance', style: 'Quarry' })
    advance(g, g.ticks)
    move(g, i, { epoch, sidearm: true, fire: true })
    assert.deepEqual(
      g.players.map((q) => q.ammo),
      [8, 5],
    )
    for (const q of g.players) {
      assert.equal(q.sidearm, false)
      assert.equal(q.knife, false)
      assert.equal(q.karambit, false)
      assert.equal(q.handgunAmmo, 12)
      assert.equal(q.handgunCool, 0)
      assert.equal(q.shot, 0)
    }
  })
}

test('primary and Cove timers run independently through knife and karambit switches', () => {
  const g = match()
  const p = g.players[0]
  move(g, 0, { scoped: true, fire: true })
  move(g, 0, { sidearm: true })
  move(g, 0, { sidearm: true, fire: true })
  assert.equal(p.cycle, cycleTicks - 2)
  assert.equal(equipped(p).cycle, 0)
  assert.equal(equipped(p).ammo, 11)
  assert.equal(p.ammo, 4)
  assert.equal(p.handgunCool, shotTicks(g.config, 'Cove'))
  move(g, 0, { reload: true })
  assert.equal(p.reload, reloadTicks(g.config, 'Ridge'))
  move(g, 0, { sidearm: true, fire: true })
  assert.equal(p.shot, 2, 'switching cannot skip the Cove cooldown')
  assert.equal(equipped(p).reload, 0)
  move(g, 0, { sidearm: true, reload: true })
  const duration = reloadTicks(g.config, 'Cove')
  assert.equal(equipped(p).reload, duration)
  assert.equal(equipped(p).reloadTotal, duration)
  for (const karambit of [false, true]) {
    move(g, 0, { knife: true, karambit, sidearm: true, swing: true, fire: true, reload: true })
    assert.equal(p.knife, true)
    assert.equal(p.karambit, karambit)
    assert.equal(p.sidearm, false)
    // The second slot cancels an unlanded strike. Switching between
    // blade families cannot bypass the cooldown or displace the sidearm.
    assert.ok(karambit ? !p.swing : p.swing > 0)
    assert.ok(g.bladeWait[0] > 0)
    assert.equal(p.shot, 2)
  }
  advance(g, duration - 5)
  assert.equal(p.reload, 1)
  assert.equal(p.ammo, 4)
  advance(g, 2)
  assert.equal(p.reload, 0)
  assert.equal(p.ammo, 5)
  assert.equal(p.handgunReload, 1)
  assert.equal(p.handgunAmmo, 11)
  move(g, 0, { sidearm: true })
  assert.equal(equipped(p).ammo, 12)
  assert.equal(equipped(p).reloadTotal, 0)
  move(g, 0, { sidearm: true, fire: true })
  assert.equal(p.handgunAmmo, 11)
  move(g, 0, {})
  assert.equal(equipped(p).ammo, 5)
  assert.equal(p.handgunAmmo, 11)
  assert.equal(p.reloadTotal, 0)
})

test('a Glock magazine can finish while an empty rifle is still cycling', () => {
  const g = match()
  const p = g.players[1]
  p.ammo = p.handgunAmmo = 1
  move(g, 1, { fire: true, pitch: -1.2 })
  const duration = reloadTicks(g.config, 'Ember', true)
  assert.equal(p.reload, duration)
  move(g, 1, { sidearm: true, reload: true })
  assert.equal(equipped(p).reloadStartAmmo, 1)
  assert.equal(equipped(p, false).reloadStartAmmo, 0)
  const handgun = reloadTicks(g.config, 'Cove')
  assert.equal(handgun, reloadTicks(g.config, 'Cove', true))
  advance(g, handgun)
  assert.equal(p.handgunAmmo, 12)
  assert.equal(p.reload, duration - handgun - 1)
  assert.ok(p.reload > 0)
  move(g, 1, { sidearm: true, fire: true, pitch: -1.2 })
  assert.equal(p.handgunAmmo, 11)
  assert.equal(p.ammo, 0)
  advance(g, p.reload)
  assert.equal(p.ammo, 8)
  assert.equal(p.handgunAmmo, 11)
})

test('Cove reloads on the twelfth press and requires release after reloading', () => {
  const g = match()
  const p = g.players[1]
  const press = () => move(g, 1, { sidearm: true, fire: true })
  const release = () => move(g, 1, { sidearm: true })
  for (let n = 1; n <= 12; n++) {
    if (n > 1) {
      release()
      advance(g, shotTicks(g.config, 'Cove') - 2)
    }
    press()
    assert.equal(p.handgunAmmo, 12 - n)
    assert.equal(p.shot, n)
    assert.equal(p.handgunReload, n === 12 ? reloadTicks(g.config, 'Cove') : 0)
  }
  advance(g, p.handgunReload - 1)
  press()
  assert.equal(p.shot, 12)
  assert.equal(p.handgunAmmo, 12)
  release()
  press()
  assert.equal(p.shot, 13)
  assert.equal(p.handgunAmmo, 11)
  assert.equal(p.ammo, 8)
})
