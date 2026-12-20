import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'

function room() {
  const game = new Game()
  game.connect(0)
  game.random = () => 0.5
  const move = (seq, changes) =>
    game.input(0, { type: 'move', epoch: game.epoch, seq, yaw: 0, pitch: 0, k: 0, ...changes })
  return { game, move, player: game.players[0], queue: game.queues[0] }
}

test('a brief delivery hitch preserves a jump and a single shot with its original aim', () => {
  const { game, move, player, queue } = room()
  move(1, { k: 16 })
  move(2, { fire: true, yaw: 0.6 })
  for (let seq = 3; seq <= 24; seq++) move(seq)
  assert.equal(queue.length, 8)
  assert.deepEqual(
    queue.map((m) => m.seq),
    [1, 2, 19, 20, 21, 22, 23, 24],
  )
  game.tick()
  assert(player.y > 0)
  assert.equal(player.shot, 0)
  game.tick()
  assert.equal(player.shot, 1)
  assert.equal(player.seq, 2)
  assert.equal(player.yaw, 0.6)
  for (let i = 0; i < 60; i++) game.tick()
  assert.equal(player.seq, 24)
  assert.equal(player.shot, 1)
  assert.equal(player.yaw, 0)
  assert.equal(queue.length, 0)
})

test('a late batch keeps equipment changes and one-shot commands in order, including slot zero', () => {
  const { game, move, queue } = room()
  move(1, { knife: true, karambit: true, swing: true })
  move(2, { reload: true })
  move(3, { utilitySlot: 0 })
  move(4, { throwSlot: 0 })
  for (let seq = 5; seq <= 12; seq++) move(seq)
  assert.deepEqual(
    queue.slice(0, 4).map((m) => m.seq),
    [1, 2, 3, 4],
  )
  assert(queue[0].swing && queue[0].karambit && queue[1].reload)
  assert.equal(queue[3].throwSlot, 0)
  assert.equal(queue.at(-1).seq, 12)
  game.disconnect(0)
  assert.equal(game.queues[0].length, 0)
})

test('an input flood cannot replay stale taps, lose the final release or increase movement speed', () => {
  const { game, move, player, queue } = room()
  const reference = room()
  move(1, { fire: true, k: 16 })
  for (let seq = 2; seq <= 70; seq++) move(seq, { k: 1 })
  move(71)
  move(70, { k: 16, fire: true })
  assert.deepEqual(
    queue.map((m) => m.seq),
    [64, 65, 66, 67, 68, 69, 70, 71],
  )
  for (let seq = 64; seq <= 71; seq++) {
    reference.move(seq, { k: seq === 71 ? 0 : 1 })
    reference.game.tick()
    game.tick()
    assert.deepEqual(player, reference.player)
  }
  assert.equal(player.shot, 0)
  assert.equal(player.y, 0)
})

test('the newest release survives a congested automatic burst and prevents further shots', () => {
  const { game, move, player, queue } = room()
  for (let seq = 1; seq <= 18; seq++) move(seq, { fire: true })
  move(19)
  assert.equal(queue.length, 8)
  assert.equal(queue.at(-1).fire, false)
  for (let i = 0; i < 8; i++) game.tick()
  const shots = player.shot
  assert.ok(shots > 0)
  assert.equal(player.seq, 19)
  for (let i = 0; i < 60; i++) game.tick()
  assert.equal(player.shot, shots)
})

test('a sustained backlog drains while normal-rate movement continues, without accelerating anyone', () => {
  const { game, player, move, queue } = room()
  const reference = room()
  for (let seq = 1; seq <= 7; seq++) move(seq, { k: 1 })
  for (let n = 1; n <= 36; n++) {
    move(n + 7, { k: 1 })
    reference.move(n, { k: 1 })
    reference.game.tick()
    game.tick()
    assert.equal(reference.player.x, player.x)
    assert.equal(reference.player.z, player.z)
    assert.equal(player.shot, 0)
    if (n < 8) assert.equal(queue.length, 7)
  }
  assert.equal(queue.length, 1)
  move(44, { knife: true, karambit: true, swing: true })
  game.tick()
  assert.equal(player.swing, 0)
  game.tick()
  assert.equal(player.seq, 44)
  assert(player.swing > 0)
})

test('late delivery at 15 or 30 fps preserves every command and never costs a movement tick', () => {
  for (const batch of [2, 4, 6, 8]) {
    const { game, player, move } = room()
    const reference = room()
    for (let t = 0; t < 96; t++) {
      if (t % batch === 0)
        for (let i = 1; i <= batch; i++) move(t + i, { k: 8, yaw: (t + i) * 0.003 })
      reference.move(t + 1, { k: 8, yaw: (t + 1) * 0.003 })
      reference.game.tick()
      game.tick()
      assert.deepEqual(player, reference.player)
    }
  }
})

test('recovering from a stall leaves a tap and release on the original ticks and preserves their aim', () => {
  const r = room()
  for (let seq = 1; seq <= 7; seq++) r.move(seq)
  for (let seq = 8; seq <= 54; seq++) {
    const tap = seq === 12 || seq === 33
    r.move(seq, { yaw: tap ? seq / 50 : 0, fire: tap, k: seq === 12 ? 16 : 0 })
    const previous = r.player.shot
    r.game.tick()
    if (r.player.shot !== previous) {
      assert([12, 33].includes(r.player.seq))
      assert.equal(r.player.yaw, r.player.seq / 50)
      if (r.player.seq === 12) assert(r.player.y > 0)
    }
  }
  assert.equal(r.player.shot, 2)
  assert.equal(r.queue.length, 1)
})

test('when batches still fluctuate by several ticks, leave the extra commands in place', () => {
  const { game, player, move } = room()
  let seq = 0
  for (let t = 0; t < 120; t++) {
    const delivery = t === 0 ? 8 : t % 3 === 0 ? 3 : 0
    for (let i = 0; i < delivery; i++) move(++seq, { k: 1 })
    game.tick()
    assert.equal(player.seq, t + 1)
  }
})
