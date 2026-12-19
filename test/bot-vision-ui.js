import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720)
  await page.route('**/bot-vision', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<link rel="icon" href="data:,">
        <script type="importmap">{"imports":{"three":"./three.js"}}</script>
        <canvas id="world"></canvas>`,
    }),
  )
  await page.goto(url + '/bot-vision')
  const samples = await page.evaluate(async () => {
    const { makeScene, loadCenter } = await import('./scene.js')
    const api = await import('./loadout.js')
    const { eye, spawn, trace } = await import('./arena.js')
    const [pilot, assets] = await Promise.all([loadCenter(), api.loadKit()])
    const world = document.getElementById('world')
    const scene = makeScene(world, pilot, { ...api, assets, name: 'Delta', suppressed: false })
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    ctx.canvas.width = 200
    ctx.canvas.height = 260
    function player(seat, z, yaw) {
      return {
        ...spawn(seat, 'spillway'),
        seat, x: 0, y: 0, z, yaw, pitch: 0, hp: 100, kick: 0,
        appearance: { style: 'Delta' }, swingProgress: 1, reloadProgress: 1, cycleProgress: 1,
      }
    }
    function sample(challenge, seat, { covered = true, zoom = 1, down = false } = {}) {
      const me = player(seat, 5, 0)
      const other = player(1 - seat, -4, Math.PI)
      // Keep both players nine meters apart. Slide sideways to clear the center block.
      if (!covered) me.x = other.x = 3.2
      if (down) {
        other.hp = 0
        other.death = { time: 0.16, side: 1, floor: 0, head: false, dx: 0, dz: -1 }
      }
      if (trace(me, other).hit === covered) throw Error('Unexpected sight line')
      const view = { ...me, y: eye, pitch: -0.08, zoom }
      const match = {
        epoch: 1, phase: 'live', map: 'spillway', effects: [], online: [true, true], challenge,
        players: seat ? [other, me] : [me, other],
      }
      scene.view.setSeat(seat)
      scene.render(view, other, 1000, 0, null, false, match, 0)
      ctx.drawImage(world, 100 - world.width / 2, 130 - world.height / 2)
      const { data } = ctx.getImageData(0, 0, 200, 260)
      let count = 0
      const rows = new Set()
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] >= 190 && data[i] > 90 + Math.max(data[i + 1], data[i + 2])) {
          count++
          rows.add(Math.floor(i / (4 * ctx.canvas.width)))
        }
      }
      return { count, height: rows.size }
    }
    return {
      control: sample(null, 0),
      behindWall: sample(true, 0),
      scoped: sample(true, 0, { zoom: 3 }),
      inView: sample(true, 0, { covered: false }),
      falling: sample(true, 0, { down: true }),
      botPOV: sample(true, 1),
      duel: sample(null, 0),
    }
  })
  console.table(samples)
  for (const name of ['behindWall', 'inView', 'scoped']) {
    assert(samples[name].count >= 140 && samples[name].height >= 65, name)
  }
  assert(samples.behindWall.count > samples.inView.count * 1.25, 'striped fill behind cover')
  assert(samples.scoped.height > samples.behindWall.height * 2, 'scope tracks the model')
  for (const name of ['control', 'falling', 'botPOV', 'duel']) {
    assert(samples[name].count < 10, name)
  }
} finally {
  await done()
}
