import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { trace, eye } from '../public/arena.js'
import { vaultBoards, boardHP } from '../public/vault-panels.js'
import { visibleFrom } from '../public/utility.js'

function match(style = 'Delta', index = 4) {
  const g = new Game('vault')
  for (let i = 0; i < 2; i++) {
    g.connect(i)
    g.input(i, { type: 'appearance', style })
  }
  for (let i = 0; i < 2; i++) g.input(i, { type: 'ready', epoch: g.epoch })
  g.ticks = 1
  g.tick()
  for (const [i, p] of g.players.entries())
    Object.assign(p, {
      x: i ? (index === 10 ? -9.04 : -11.1) : -5.2,
      y: 0,
      z: vaultBoards[index].z,
      yaw: i ? -Math.PI / 2 : Math.PI / 2,
    })
  g.random = () => 0
  return g
}
function fire(g, i = 0, pitch = -0.044) {
  const p = g.players[i]
  g.input(i, {
    type: 'move',
    epoch: g.epoch,
    seq: p.seq + 1,
    fire: true,
    yaw: p.yaw,
    pitch,
    scoped: true,
  })
}
function wait(g, n = 1) {
  for (let i = 0; i < n; i++) g.tick()
}

test('Vault planks are solid until the third hit, then open just one lane in this room', () => {
  const a = match(),
    b = match()
  const [p, q] = a.players
  const saved = a.state().boards
  for (let hit = 1; hit <= 3; hit++) {
    fire(a)
    a.tick()
    assert.equal(p.impact.board, 4)
    assert.equal(a.state().boards[4], boardHP - hit)
    assert.equal(p.impact.hit, false)
    assert.equal(q.hp, 100)
    wait(a, 14)
  }
  assert.deepEqual(saved, b.state().boards)
  assert(!visibleFrom(p, eye, q.x, eye, q.z, b.boards))
  assert(visibleFrom(p, eye, q.x, eye, q.z, a.boards))
  const side = { ...p, z: vaultBoards[1].z }
  assert(!visibleFrom(side, eye, q.x, eye, side.z, a.boards))
  fire(a)
  a.tick()
  assert.equal(p.impact.board, undefined)
  assert.equal(q.hp, 66)
  a.reset('countdown')
  assert.deepEqual(a.boards, saved)
})
test('both sniper primaries penetrate a single intact board at reduced damage in either direction', () => {
  for (const style of ['Ridge', 'Quarry'])
    for (const seat of [0, 1])
      for (const i of [1, 4, 7, 10]) {
        const g = match(style, i)
        fire(g, seat)
        g.tick()
        const hit = g.players[seat].impact
        assert.equal(hit.hit, true)
        assert.equal(hit.board, i)
        assert.equal(hit.entry.length, 3)
        assert.equal(g.boards[i], 0)
        assert.equal(g.players[1 - seat].hp, 35)
        assert.equal(g.boards.filter((h) => h < 3).length, 1)
      }
})
test('a teammate or target in front of wood stops the shot, and a frame stops even a sniper', () => {
  const g = match('Ridge')
  const [p, q] = g.players
  q.x = -6.6
  fire(g)
  g.tick()
  assert.equal(q.hp, 0)
  assert(g.boards.every((v) => v === boardHP))
  for (const z of [-6.8, -9.7, 3.0, 6.1]) {
    const r = trace({ ...p, z }, { ...q, x: -11, z }, [-1, 0, 0], g.boards, true)
    assert(!r.hit && !r.entry && r.board == null)
  }
  const door = trace({ ...p, x: 5, z: 0 }, { ...q, x: 10, z: 0 }, [1, 0, 0], g.boards, true)
  assert(!door.hit && !door.entry && door.board == null)
  const steep = trace(p, null, [-0.45, 0, Math.sqrt(1 - 0.45 ** 2)], g.boards, true)
  assert(!steep.entry)
})
test('simultaneous rifle fire cannot shoot through a board broken on the same tick', () => {
  const g = match()
  g.boards[4] = 1
  fire(g, 0)
  fire(g, 1)
  g.tick()
  assert.equal(g.boards[4], 0)
  assert.deepEqual(
    g.players.map((p) => p.hp),
    [100, 100],
  )
})
test('shotgun pellets splinter wood but cannot reach a player behind an intact panel on that shot', () => {
  const g = match('Spas')
  fire(g)
  g.tick()
  assert(g.boards.includes(0))
  assert.equal(g.players[1].hp, 100)
})
