import assert from 'node:assert/strict'
import { setup } from './browser.js'

// Hold the terrain photos until the placeholder textures have been uploaded.
// The camera, animation clock and light stay fixed between captures.
const { url, tab, done } = await setup()
const gate = Promise.withResolvers()
try {
  const page = await tab(640, 360)
  const photos = new Set()
  await page.route('**/ridge-*.jpg', async (route) => {
    photos.add(new URL(route.request().url()).pathname)
    await gate.promise
    await route.continue()
  })
  await page.route(url + '/terrain-test', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script><canvas></canvas>',
    }),
  )
  await page.goto(url + '/terrain-test')
  await page.evaluate(async () => {
    const { makeScene, loadCenter } = await import('/scene.js')
    const { overview } = await import('/views.js')
    const canvas = document.querySelector('canvas')
    const scene = makeScene(canvas, await loadCenter(), null, 'ridgeline')
    const gl = canvas.getContext('webgl2')
    function frame(map) {
      scene.setMap(map)
      scene.render(overview(map), null, 0, 0, null, true)
      const pixels = new Uint8Array(canvas.width * canvas.height * 4)
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      const code = gl.getError()
      if (code !== gl.NO_ERROR) throw Error(map + ' WebGL error ' + code)
      return pixels
    }
    const first = frame('ridgeline')
    window.verifyTerrain = async () => {
      const { ridgeImagesReady } = await import('/ridge-finish.js')
      await ridgeImagesReady()
      const loaded = frame('ridgeline')
      frame('spillway')
      const revisited = frame('ridgeline')
      function changed(pixels) {
        let count = 0
        for (let i = 0; i < first.length; i += 4)
          if (Math.abs(pixels[i + 1] - first[i + 1]) > 10) count++
        return count / (first.length / 4)
      }
      return [changed(loaded), changed(revisited)]
    }
  })
  gate.resolve()
  const fractions = await page.evaluate(() => window.verifyTerrain())
  assert.deepEqual([...photos].sort(), [
    '/ridge-granite.jpg',
    '/ridge-grass.jpg',
    '/ridge-trail.jpg',
  ])
  for (const f of fractions) assert.ok(f > 0.01, 'Terrain is still showing placeholder colors')
  console.log('Ridgeline textures rendered after delayed decoding and a round trip', fractions)
} finally {
  gate.resolve()
  await done()
}
