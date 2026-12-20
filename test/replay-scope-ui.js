import assert from 'node:assert/strict'
import { matchFixture, until } from './match-fixture.js'
import { magnification, verticalField } from '../public/focus.js'

const match = await matchFixture({
  map: 'spillway',
  goal: 1,
  reduced: true,
  place(g) {
    Object.assign(g.players[0], { x: -3.45, z: 7, yaw: 0, pitch: 0 })
    Object.assign(g.players[1], { x: -3.45, z: -7, yaw: Math.PI, pitch: 0 })
  },
})
try {
  const [h, v] = await match.start()
  await h.click('[data-pick="Ridge"]')
  const game = await match.round(1)
  await v.evaluate(async () => {
    const { Scene } = await import('./three.js')
    const after = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (renderer.domElement.id === 'world' && this.fog) window.fov = camera.fov
      after.call(this, renderer, scene, camera, ...args)
    }
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (source.id === 'replay-lens') window.exportedScope = true
      return draw.call(this, source, ...args)
    }
  })
  await until(() => game.roundTick > 32)
  await h.keyboard.press('z')
  await until(() => v.s.players[0].scoped)
  await h.keyboard.press('j')
  await until(() => v.s.phase === 'match')
  assert.equal(v.s.players[1].fatal.owner, 0)
  assert(v.s.players[0].scoped)
  await v.click('#open-replay')
  await v.waitForSelector('#replay-view:visible')
  const lens = (on) =>
    v.waitForFunction(
      ([target, on]) => {
        const lens = document.querySelector('#replay-lens')
        const world = document.querySelector('#world')
        if (!window.fov || Math.abs(window.fov - target) > 1e-6 || lens.hidden === on) return false
        if (!on) return true
        return (
          lens.width === world.width &&
          lens.height === world.height &&
          lens.getContext('2d').getImageData(1, 1, 1, 1).data[3] === 255
        )
      },
      [verticalField(on ? magnification : 1), on],
    )
  const seek = (last) =>
    v.locator('#replay-seek').evaluate((e, last) => {
      e.value = last ? e.max : e.min
      e.dispatchEvent(new Event('input'))
    }, last)
  await seek(false)
  await lens(false)
  await seek(true)
  await lens(true)
  await v.click('#replay-you')
  await lens(false)
  await v.click('#replay-bot')
  await lens(true)
  await v.setViewportSize({ width: 375, height: 667 })
  await v.waitForFunction(() => {
    const lens = document.querySelector('#replay-lens')
    return lens.width < lens.height
  })
  await lens(true)
  await v.click('#replay-speed')
  await seek(false)
  await lens(false)
  await seek(true)
  await lens(true)
  const download = v.waitForEvent('download')
  await v.click('#replay-save')
  const clip = await download
  assert.equal(await clip.failure(), null)
  assert(await v.evaluate(() => window.exportedScope))
  await v.keyboard.press('Escape')
  await v.waitForSelector('#menu:visible')
  assert.equal(await v.locator('#replay-lens').evaluate((e) => e.width + e.height), 0)
  console.log('Scoped Final Play retained the rival lens through seek, POV, resize and export')
} finally {
  await match.close()
}
