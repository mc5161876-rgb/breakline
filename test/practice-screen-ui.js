import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { Game } from '../game.js'
import { strikeTick } from '../public/duel.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(640, 400)
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  const ratios = await page.evaluate(async () => {
    const kit = await import('/loadout.js')
    const { makeScene, loadCenter } = await import('/scene.js')
    const { spawn, eye } = await import('/arena.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const world = document.querySelector('#world')
    const game = makeScene(world, pilot, { ...kit, assets, name: 'Delta' }, 'solstice')
    const q = { ...spawn(1, 'solstice'), hp: 100, knife: true, x: -1.15, z: 19.35 }
    const p = { ...spawn(0, 'solstice'), hp: 100, y: eye }
    const screen = document.createElement('canvas')
    screen.width = 160
    screen.height = 120
    const ctx = screen.getContext('2d', { willReadFrequently: true })
    function read(target, practice) {
      game.render(p, target, 1000, 0, null, false, practice ? { practice: { target: q } } : null, 0)
      ctx.drawImage(world, -240, -140)
      return ctx.getImageData(0, 0, 160, 120).data
    }
    function distance(a, b) {
      let difference = 0
      for (let i = 0; i < a.length; i++) difference += Math.abs(a[i] - b[i])
      return difference
    }
    return [0.2, 0.44, 0.78].map((offset) => {
      p.z = q.z + offset
      const back = read(null, false),
        full = read(q, false)
      const faded = read(q, true),
        live = read(q, false)
      const body = distance(full, back)
      return {
        offset,
        body,
        fraction: distance(faded, back) / body,
        leak: distance(full, live) / body,
      }
    })
  })
  for (const { offset, body, fraction, leak } of ratios) {
    assert(body > 100000)
    if (offset < 0.25) assert(fraction < 0.03)
    else if (offset < 0.7) assert(fraction > 0.18 && fraction < 0.7)
    else assert(fraction > 0.99)
    assert(leak < 0.005, 'live opponent retained practice fade')
  }
  const g = new Game('solstice')
  g.connect(0)
  g.input(0, { type: 'practice', mode: 'still', epoch: g.epoch })
  const q = g.practice.target
  Object.assign(g.players[0], { x: q.x, z: q.z + 0.2 })
  g.input(0, {
    type: 'move',
    seq: 1,
    epoch: g.epoch,
    yaw: 0,
    pitch: 0,
    k: 0,
    knife: true,
    swing: true,
  })
  for (let t = 0; t <= strikeTick; t++) g.tick()
  assert.equal(q.hp, 40)
  console.log(
    'Practice proximity coverage',
    ratios.map((r) => Math.round(100 * r.fraction) + '%').join(', '),
    'and full live + melee restored',
  )
} finally {
  await done()
}
