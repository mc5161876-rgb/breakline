import assert from 'node:assert/strict'
import test from 'node:test'
import threads from 'node:worker_threads'
import { graph, hasGraph } from '../bot-navigation.js'
// Separate module instance for the untouched synchronous cache.
import { graph as reference } from '../bot-navigation.js?reference'
import { prepareRoutes } from '../bot-routes.js'
import { maps } from '../public/maps.js'
import { spawn } from '../public/arena.js'

const index = (n) => n.i

test('if worker startup fails the cache remains empty and can be retried', async (t) => {
  t.mock.method(threads, 'Worker', function () {
    throw new Error('unavailable')
  })
  const warning = t.mock.method(console, 'warn', () => {})
  await prepareRoutes('oilrig')
  assert(!hasGraph('oilrig'))
  assert.equal(warning.mock.callCount(), 1)
})

test('worker builds exactly the same routes, link order and map references as local setup', async () => {
  for (const [id, map] of Object.entries(maps)) {
    assert(!hasGraph(id))
    const ready = prepareRoutes(id)
    assert.equal(ready, prepareRoutes(id))
    await ready
    assert(hasGraph(id), id)
    const actual = graph(id)
    const expected = reference(id)
    await prepareRoutes(id)
    assert.equal(graph(id), actual)
    assert.equal(actual.points.length, expected.points.length)
    assert.deepEqual(Array.from(actual.reachable, index), Array.from(expected.reachable, index))
    for (const [ladder, { lower, upper }] of expected.mounts) {
      const pair = actual.mounts.get(ladder)
      assert.equal(pair.lower.i, lower.i)
      assert.equal(pair.upper.i, upper.i)
      assert.equal(pair.lower.lift.ladder, ladder)
      assert.equal(pair.lower.lift.to, pair.upper)
    }
    for (const n of expected.points) {
      const q = actual.points[n.i]
      assert.equal(q.x, n.x)
      assert.equal(q.y, n.y)
      assert.equal(q.z, n.z)
      assert.equal(q.ceiling, n.ceiling)
      assert.equal(q.stair, n.stair)
      assert.equal(q.passage, n.passage)
      assert.deepEqual(q.planks, n.planks)
      assert.equal(q.zip?.line, n.zip?.line)
      assert.equal(q.zip?.to.i, n.zip?.to.i)
      assert.equal(q.edges.length, n.edges.length)
      for (let j = 0; j < n.edges.length; j++) assert.equal(q.edges[j], actual.points[n.edges[j].i])
    }
    for (const boards of [map.boards?.map(() => 3), map.boards?.map(() => 0)]) {
      const path = (grid) => grid.path(spawn(0, id), spawn(1, id), boards).map(index)
      assert.deepEqual(path(actual), path(expected))
    }
  }
})
