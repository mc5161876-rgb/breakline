import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { bundleClient } from '../bundle-client.js'
import { buildHosted, startOnlineGame } from '../online-game.js'
import { version } from '../public/build.js'

// Keep one browser and one origin through a simulated code-only release.
// A fresh deployment should invalidate the code but reuse the same models.
const bundle = await bundleClient()
const browser = await chromium.launch({
  channel: process.env.BREAKLINE_BROWSER || 'chromium',
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
const directory = pathToFileURL((await mkdtemp(join(tmpdir(), 'breakline-ui-'))) + sep)
let game, port, first
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await page.addInitScript(() => performance.setResourceTimingBufferSize(1200))
  for (const id of [1, 2]) {
    await buildHosted(directory, Buffer.concat([bundle, Buffer.from('\n// release ' + id)]))
    game = await startOnlineGame({ hosted: true, directory, port })
    port = game.server.address().port
    await page.goto(game.origin + game.prefix)
    await page.waitForSelector('#startup', { state: 'detached' })
    assert.equal(await page.getAttribute('#world', 'data-build'), version)
    const report = await page.evaluate(() => {
      const entries = performance.getEntriesByType('resource')
      const models = entries.filter((e) => e.name.endsWith('.glb'))
      return {
        client: entries.find((e) => e.name.endsWith('/client.js')).name,
        names: models.map((e) => e.name).sort(),
        transferred: models.reduce((sum, e) => sum + e.transferSize, 0),
      }
    })
    assert.equal(report.names.length, 9)
    assert(report.names.every((name) => name.includes('/file-')))
    if (first) {
      assert.notEqual(report.client, first.client)
      assert.deepEqual(report.names, first.names)
      assert.equal(report.transferred, 0)
    } else {
      assert(report.transferred > 0)
      first = report
    }
    console.log('Build', id, 'model bytes transferred:', report.transferred)
    await page.goto('about:blank')
    game.stop()
    game = null
  }
  assert.deepEqual(errors, [])
} finally {
  game?.stop()
  await browser.close()
  await rm(directory, { recursive: true, force: true })
}
