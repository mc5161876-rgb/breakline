import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { setup } from './browser.js'
const { url, tab, done } = await setup()
try {
  const page = await tab(1920, 1080)
  await page.route(url + '/detail', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><canvas></canvas><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/detail')
  await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')
    const { makeScene, loadCenter } = await import('/scene.js')
    const { spawn, eye } = await import('/arena.js')
    const { maps } = await import('/maps.js')
    const api = await import('/loadout.js')
    const assets = await api.loadKit()
    let renderer
    const game = makeScene(canvas, await loadCenter(), {
      ...api,
      assets,
      name: 'Delta',
      suppressed: false,
      firstPerson(s, r, ...args) {
        renderer = r
        return api.firstPerson(s, r, ...args)
      },
    })
    let counts = []
    const submit = renderer.renderBufferDirect
    renderer.renderBufferDirect = function (c, s, g, m, o, group) {
      if (['Flint', 'Harbor'].includes(o.name))
        counts.push([s ? 'body' : 'shadow', g.index.count / 3])
      return submit.call(this, c, s, g, m, o, group)
    }
    window.sample = ({ map, distance, zoom, rig, sky }) => {
      game.setMap(map)
      const [p, r] = [0, 1].map((seat) => ({
        ...spawn(seat, map),
        hp: 100,
        shot: 0,
        appearance: { style: 'Ember', wardrobe: { rig } },
        reloadProgress: 1,
        reloadTail: 0,
        cycleProgress: 1,
        swingProgress: 1,
      }))
      p.zoom = zoom
      r.x = p.x
      r.z = p.z - distance
      if (sky) p.y = r.y = 22
      p.pitch = -Math.atan(0.67 / distance)
      const m = { map, players: [p, r], effects: [], epoch: 1 }
      for (let i = 0; i < 3; i++) {
        counts = []
        r.x = p.x + 0.02 * (2 - i)
        game.render({ ...p, y: p.y + eye }, r, 2000, 0, null, false, m, 1 / 60)
      }
      const gl = renderer.getContext()
      const detail = canvas.toDataURL()
      return { counts, triangles: game.stats().triangles, error: gl.getError(), detail }
    }
  })
  await page.waitForTimeout(300)
  for (const rig of ['Harbor', 'Flint'])
    for (const [map, distance, zoom, sky] of [
      ['spillway', 8, 1, false],
      ['oilrig', 6, 1, false],
      ['canopy', 6, 1, false],
      ['oilrig', 20, 1, true],
      ['oilrig', 20, 3, true],
      ['canopy', 34, 1, true],
      ['spillway', 20, 1, false],
    ]) {
      const { counts, triangles, error, detail } = await page.evaluate(
        (args) => window.sample(args),
        { map, distance, zoom, rig, sky },
      )
      const name = [rig, map, distance, zoom].join('-')
      console.log(name, counts, triangles)
      if (process.env.DETAIL_DIR)
        writeFileSync(
          process.env.DETAIL_DIR + '/' + name + '.png',
          Buffer.from(detail.split(',')[1], 'base64'),
        )
      assert.equal(error, 0)
      if (!process.env.REFERENCE) {
        assert.deepEqual(
          counts.find(([part]) => part === 'body'),
          ['body', distance > 18 && zoom === 1 ? 38000 : 76000],
        )
        const shadow = counts.find(([part]) => part === 'shadow')
        if (shadow) assert(shadow[1] <= 12000)
      }
    }
} finally {
  await done()
}
