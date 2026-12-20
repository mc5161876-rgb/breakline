import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { maps } from '../public/maps.js'
import { castWorld, radius, trace, traceTarget } from '../public/arena.js'
import { collisionCells, sightTree } from '../public/collision-cells.js'

test('all obstacle corners and walkable margins are represented without reordering contacts', () => {
  for (const [id, map] of Object.entries(maps)) {
    const cells = collisionCells(map, radius)
    const solids = map.obstacles ?? map.boxes
    for (const [index, b] of solids.entries()) {
      for (const dx of [-1, 0, 1])
        for (const dz of [-1, 0, 1]) {
          const result = cells(b.x + dx * (b.w / 2 + radius), b.z + dz * (b.d / 2 + radius))
          assert(result.includes(index), id + ' missing contact ' + index)
          assert(
            result.every((v, i, a) => !i || v > a[i - 1]),
            id + ' contact order',
          )
        }
    }
    // Landing checks can start beyond a map boundary.
    assert.deepEqual(
      cells(map.width, map.depth),
      solids.map((_, i) => i),
    )
  }
})

test('shot tree bounds conservatively contain every static blocker in the original map', () => {
  for (const [id, map] of Object.entries(maps)) {
    const blockers = map.sightBoxes ?? map.boxes
    const original = blockers.slice()
    const root = sightTree(blockers)
    const seen = []
    function inspect(node, path) {
      if (!node.boxes) {
        inspect(node.left, [...path, node])
        inspect(node.right, [...path, node])
        return
      }
      for (const b of node.boxes) {
        seen.push(b)
        for (const n of path.concat(node)) {
          assert(Math.abs(b.x - n.x) + b.w / 2 <= n.w / 2, id + ' width')
          assert(Math.abs(b.z - n.z) + b.d / 2 <= n.d / 2, id + ' depth')
          assert(b.y >= n.y && b.y + b.h <= n.y + n.h, id + ' height')
        }
      }
    }
    inspect(root, [])
    assert.equal(sightTree(blockers), root)
    assert.equal(seen.length, original.length)
    assert.deepEqual(new Set(seen), new Set(original))
    assert(
      original.every((b, i) => blockers[i] === b),
      id + ' source order',
    )
  }
})

test('one ray traced across multiple bodies preserves each room’s broken glass and sniper entry', () => {
  const map = 'vault'
  const { x, z } = maps[map].boards[1]
  const p = { x: x + 2, z, y: 0, map }
  const d = [-1, 0, 0]
  const closed = maps[map].boards.map(() => 3)
  const open = closed.slice()
  open[1] = 0
  const [near, far] = new Game(map).players
  Object.assign(near, { x: x + 1, z, y: 0 })
  Object.assign(far, { x: x - 1, z, y: 0 })
  for (const [boards, sniper] of [
    [closed, false],
    [open, false],
    [closed, true],
    [closed, false],
  ]) {
    const world = castWorld(p, d, boards, sniper)
    const first = traceTarget(world, near)
    const second = traceTarget(world, far)
    assert(first.hit && !first.entry && first.board === undefined)
    assert.equal(second.hit, sniper || boards === open)
    assert.equal(Boolean(second.entry), sniper)
    assert.equal(second.board, boards === open ? undefined : 1)
    assert.deepEqual(trace(p, near, d, boards, sniper), first)
    assert.deepEqual(trace(p, far, d, boards, sniper), second)
    assert.deepEqual(traceTarget(world, near), first)
  }
})
