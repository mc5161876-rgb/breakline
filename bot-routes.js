// Only a selected bot map pays setup costs. A single background job builds
// the static routes shared by all rooms. Board health stays in each game.
import threads, { parentPort, workerData } from 'node:worker_threads'
import { setImmediate as yieldLoop } from 'node:timers/promises'
import { graph, hasGraph, installGraph, spatialIndex } from './bot-navigation.js'
import { maps } from './public/maps.js'

// Transfer indexes rather than cloning a cyclic graph of up to 40,000
// objects. Double precision and node/edge order matter for path tie breaks.
function pack(id) {
  const map = maps[id]
  const { points, mounts, reachable } = graph(id)
  const coords = new Float64Array(points.length * 4)
  const edges = new Uint32Array(points.reduce((count, n) => count + n.edges.length + 1, 0))
  const details = []
  let at = 0
  for (const n of points) {
    const j = n.i * 4
    coords[j] = n.x
    coords[j + 1] = n.y
    coords[j + 2] = n.z
    coords[j + 3] = n.ceiling
    edges[at++] = n.edges.length
    for (const q of n.edges) edges[at++] = q.i
    if (n.stair || n.planks || n.zip)
      details.push({
        i: n.i,
        stair: n.stair && map.boxes.indexOf(n.stair),
        planks: n.planks,
        passage: n.passage,
        zip: n.zip && [map.cables.indexOf(n.zip.line), n.zip.to.i],
      })
  }
  const ladders = Array.from(mounts, ([l, { lower, upper }]) => [
    map.ladders.indexOf(l),
    lower.i,
    upper.i,
  ])
  const order = Uint32Array.from(reachable, (n) => n.i)
  parentPort.postMessage({ coords, edges, details, ladders, order }, [
    coords.buffer,
    edges.buffer,
    order.buffer,
  ])
}

async function restore(id, { coords, edges, details, ladders, order }) {
  const map = maps[id]
  const { add, lookup } = spatialIndex(map)
  const points = new Array(coords.length / 4)
  const mounts = new Map(),
    reachable = new Set()
  // Yield during assembly too. Never publish a partly populated graph.
  for (let i = 0; i < points.length; i++) {
    const j = i * 4
    points[i] = {
      x: coords[j],
      y: coords[j + 1],
      z: coords[j + 2],
      i,
      edges: null,
      ceiling: coords[j + 3],
      stair: undefined,
    }
    if ((i & 2047) === 2047) await yieldLoop()
  }
  for (const { i, stair, planks, passage, zip } of details) {
    const n = points[i]
    if (stair != null) n.stair = map.boxes[stair]
    if (planks) n.planks = planks
    if (passage) n.passage = passage
    if (zip) n.zip = { line: map.cables[zip[0]], to: points[zip[1]] }
  }
  for (const [index, a, b] of ladders) {
    const ladder = map.ladders[index],
      lower = points[a],
      upper = points[b]
    lower.lift = { to: upper, ladder }
    mounts.set(ladder, { lower, upper })
  }
  let at = 0
  for (const n of points) {
    if (!n.passage) add(n)
    const count = edges[at++]
    n.edges = new Array(count)
    for (let j = 0; j < count; j++) n.edges[j] = points[edges[at++]]
    if (n.i < order.length) reachable.add(points[order[n.i]])
    if ((n.i & 1023) === 1023) await yieldLoop()
  }
  installGraph(id, points, lookup, mounts, reachable)
}

if (workerData?.botRoutes) pack(workerData.botRoutes)

function build(id) {
  return new Promise((resolve, reject) => {
    const worker = new threads.Worker(new URL(import.meta.url), {
      workerData: { botRoutes: id },
      execArgv: [],
    })
    const timeout = setTimeout(() => worker.terminate(), 5000)
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', (code) => {
      clearTimeout(timeout)
      reject(new Error('Route worker exited before sending a map (' + code + ')'))
    })
  })
}

const pending = new Map()
let queue = Promise.resolve()
export function prepareRoutes(id) {
  if (hasGraph(id)) return Promise.resolve()
  if (pending.has(id)) return pending.get(id)
  queue = queue.then(async () => {
    try {
      if (!hasGraph(id)) await restore(id, await build(id))
    } catch (err) {
      // The normal synchronous graph() path remains available to the game
      // if a host cannot start worker threads.
      console.warn('Using local route builder for', id, err.message)
    } finally {
      pending.delete(id)
    }
  })
  pending.set(id, queue)
  return queue
}
