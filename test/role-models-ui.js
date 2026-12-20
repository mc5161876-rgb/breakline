// Exercise the same browser glTF path as a fresh player. This catches missing
// release assets, invalid textile masks and broken weights before portrait capture.
import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { characterPoses } from '../public/wardrobe.js'

const { tab, url, done } = await setup()
try {
  const page = await tab(480, 320)
  const requests = []
  page.on('request', (r) => {
    if (/\/crew-.*\.glb$/.test(r.url())) requests.push(r.url())
  })
  await page.route('**/studio', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const bad = await page.evaluate(async () => {
    const { prepareRole } = await import('/role-models.js')
    return Promise.all([{}, { role: '__proto__' }, { role: '../not-a-character' }].map(prepareRole))
  })
  assert.deepEqual(bad, [true, false, false])
  assert.deepEqual(requests, [])
  const seen = new Set()
  for (const pose of characterPoses) {
    const report = await page.evaluate(async (kit) => {
      const { prepareRole, roleBody } = await import('/role-models.js')
      const loaded = await Promise.all([
        prepareRole(kit),
        prepareRole({ ...kit, skin: 'Ivory', gloves: 'Forest' }),
      ])
      if (!loaded.every(Boolean)) return { loaded }
      const { geometry, material } = roleBody(kit)
      const { position, skinIndex, skinWeight, uv, _pattern } = geometry.attributes
      const count = position.count
      let bad = 0
      for (let i = 0; i < count; i++) {
        let sum = 0
        for (let j = 0; j < 4; j++) {
          const index = skinIndex.getComponent(i, j)
          const weight = skinWeight.getComponent(i, j)
          if (!Number.isInteger(index) || index < 0 || index >= 12 || weight < 0 || weight > 1)
            bad++
          sum += weight
        }
        if (!Number.isFinite(sum) || Math.abs(sum - 1) > 0.001) bad++
      }
      const finite = [position, uv, _pattern, skinWeight].every(
        (a) => a.count === count && a.array.every(Number.isFinite),
      )
      return {
        id: roleBody(kit).id,
        loaded,
        count,
        bad,
        finite,
        height: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
        texture: material.map?.image.width,
      }
    }, pose)
    const label = JSON.stringify({ pose, report })
    assert.deepEqual(report.loaded, [true, true], label)
    assert.equal(report.bad, 0, label)
    assert(report.finite && report.count > 1000 && report.texture >= 512, label)
    assert(report.height > 1.45 && report.height < 2.5, label)
    seen.add(report.id)
  }
  assert(seen.size >= 24)
  assert.equal(requests.length, seen.size)
  console.log(
    characterPoses.length,
    'character variants,',
    seen.size,
    'fitted models. Every file fetched once and validated.',
  )
} finally {
  await done()
}
