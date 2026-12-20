// Run with node test/kit-shading-ui.js. Exercise the actual module worker,
// and the same loadout without a worker or functioning shading download.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  await page.route('**/studio', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const result = await page.evaluate(async () => {
    const { loadKit } = await import('./loadout.js')
    const { surfacePixels } = await import('./kit-surface.js')
    const { prepareFinish } = await import('./finish.js')
    const { promise, resolve } = Promise.withResolvers()
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', resolve)
      }
    }
    const read = prepareFinish()
    await Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(Error('No texture worker result')), 5000)),
    ])
    const { pixels } = await read()
    const expected = surfacePixels()
    const sameWear = expected.every((byte, i) => byte === pixels?.[i])

    async function inspect() {
      const kit = await loadKit()
      const arrays = []
      for (const root of [kit.props, kit.hands, kit.guestHands])
        root.traverse(({ geometry }) => {
          const shade = geometry?.attributes.kitCavity
          if (shade) arrays.push(shade.array)
        })
      const cached = new Set(arrays.map((a) => a.buffer)).size === 1
      const bytes = new Uint8Array(await new Blob(arrays).arrayBuffer())
      return { bytes, cached }
    }
    const normal = await inspect()
    const originalFetch = window.fetch
    window.Worker = undefined
    window.fetch = (path, ...args) =>
      String(path).endsWith('kit-shading.bin')
        ? new Promise(() => {})
        : originalFetch(path, ...args)
    const fallback = await Promise.race([
      inspect(),
      new Promise((_, reject) => setTimeout(() => reject(Error('Waiting on optional data')), 5000)),
    ])
    return {
      sameWear,
      fast: normal.cached,
      fallback: !fallback.cached,
      sameShading:
        normal.bytes.length === fallback.bytes.length &&
        normal.bytes.every((byte, i) => byte === fallback.bytes[i]),
    }
  })
  assert.deepEqual(result, { sameWear: true, fast: true, fallback: true, sameShading: true })
  console.log('Worker texture and packed contact shading match local generation byte for byte.')
} finally {
  await done()
}
