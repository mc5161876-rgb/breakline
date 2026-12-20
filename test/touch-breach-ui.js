import assert from 'node:assert/strict'
import { matchFixture, until } from './match-fixture.js'
import { maps } from '../public/maps.js'

const viewports = [
  [320, 568],
  [390, 780],
  [820, 1180],
  [1024, 768],
  [667, 375],
  [440, 320],
  [390, 300],
  [320, 300],
  [568, 320],
  [480, 360],
  [360, 640],
  [430, 580],
  [375, 667],
  [390, 844],
  [506, 389],
  [560, 690],
  [700, 830],
  [940, 1024],
]
for (const map of ['vault', 'flare']) {
  const glass = map === 'flare'
  const n = glass ? maps.flare.panels.findIndex((p) => p.glass && p.x < 0) : 0
  const b = maps[map].boards[n * 6 + 1]
  function place(g) {
    const alongX = b.w > b.d
    Object.assign(g.players[0], {
      x: b.x + (alongX ? 0 : 1),
      y: 0,
      z: b.z + (alongX ? 1 : 0),
      yaw: alongX ? 0 : Math.PI / 2,
      pitch: 0,
    })
  }
  const match = await matchFixture({ map, place, touch: true })
  try {
    const [p, q] = await match.start()
    await match.round(1)
    const aiming = p.locator('#touch-melee')
    await aiming.waitFor({ state: 'visible', timeout: 5000 })
    const player = p.s.players[0]
    assert.equal((await aiming.textContent()).trim(), glass ? 'Shatter' : 'Breach')
    assert.equal(await q.isVisible('#touch-melee'), false)
    const failures = []
    for (const [width, height] of viewports) {
      await p.setViewportSize({ width, height })
      await p.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      )
      const conflict = await aiming.evaluate((el) => {
        const b = el.getBoundingClientRect()
        const items = [
          ...document.querySelectorAll(
            '#touch-controls > *,#touch-target,#score,#notice:not(:empty),#health,#ammo',
          ),
        ].filter((e) => e !== el && e.getClientRects().length)
        const conflicts = items
          .filter((e) => {
            const r = e.getBoundingClientRect()
            return (
              Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 &&
              Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1
            )
          })
          .map((e) => e.id)
        if (!el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
          conflicts.push('tap')
        if (b.top < innerHeight / 2 + 25 && b.bottom > innerHeight / 2 - 25)
          conflicts.push('reticle')
        return conflicts
      })
      if (conflict.length) failures.push({ width, height, conflict })
      if (process.env.TOUCH_PREVIEW_DIR && glass)
        await p.screenshot({
          path: process.env.TOUCH_PREVIEW_DIR + '/glass-' + width + 'x' + height + '.png',
        })
    }
    assert.deepEqual(failures, [])
    await p.setViewportSize({ width: 667, height: 375 })
    await aiming.tap()
    await until(() =>
      [p, q].every((page) => page.s.players[0].breaches === 1 && !page.s.players[0].knife),
    )
    await aiming.waitFor({ state: 'hidden' })
    for (const page of [p, q]) {
      assert.equal(page.s.players[0].ammo, player.ammo)
      assert.equal(page.s.players[0].shot, player.shot)
      assert.equal(page.s.boards.filter((hp) => hp === 0).length, glass ? 6 : 3)
    }
    console.log(
      map,
      viewports.length,
      'touch sizes. One tap breaches, returns to the gun and releases the button.',
    )
  } finally {
    await match.close()
  }
}
