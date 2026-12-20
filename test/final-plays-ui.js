import assert from 'node:assert/strict'
import { matchFixture, until } from './match-fixture.js'
import { eyeHeight } from '../public/stance.js'

const names = ['Sparrow', 'Night Owl']
const match = await matchFixture({
  map: 'spillway',
  goal: 1,
  names,
  kits: [{ ring: 'Undertow' }, { blade: 'Machete' }],
  place(g) {
    Object.assign(g.players[0], { x: 0, z: 6, yaw: 0, pitch: 0 })
    Object.assign(g.players[1], { x: 0, z: 4.73, yaw: Math.PI, pitch: 0 })
  },
})

try {
  const pages = await match.start()
  const [h, g] = pages
  for (const p of pages) {
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.evaluate(async () => {
      const { Scene } = await import('./three.js')
      const after = Scene.prototype.onAfterRender
      Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
        if (renderer.domElement.id === 'world') {
          if (this.fog) window.cameraPose = camera.position.toArray()
          else {
            window.foreground = []
            this.traverseVisible((o) => {
              if (o.name) window.foreground.push(o.name)
            })
          }
        }
        after.call(this, renderer, scene, camera, ...args)
      }
    })
  }
  const arena = await match.round(1)
  assert.equal(arena.appearance[0].ring, 'Undertow')
  await h.keyboard.press('6')
  await h.keyboard.press('e')
  await g.keyboard.press('3')
  await g.keyboard.press('e')
  await until(() => arena.players.every((p) => p.crouch === 1 && p.knife))
  await until(() => arena.roundTick > 184)
  const hands = []
  const strokes = []
  for (let n = 0; n < 2; n++) {
    await h.mouse.down()
    await until(() => arena.players[0].swing > 0)
    await h.mouse.up()
    hands.push(arena.players[0].swingReverse)
    await until(() => arena.players[0].bladeHits === n + 1)
    strokes.push(arena.roundTick)
    if (!n) await until(() => arena.players[0].swing === 0)
  }
  assert.deepEqual(hands, [false, true])
  await until(() => pages.every((p) => p.s.phase === 'match'))
  const last = h.s
  assert.equal(last.players[1].fatal.weapon, 'Undertow')
  for (const [i, p] of pages.entries()) {
    await p.waitForSelector('#open-replay:visible')
    assert(await p.isHidden('#save-result'))
    await p.click('#open-replay')
    await p.waitForSelector('#replay-view:visible')
    assert.equal(await p.innerText('#replay-bot'), i ? 'RIVAL POV' : 'YOUR POV')
    assert.equal(await p.locator('#replay-marks i').count(), 2)
    await p.keyboard.press('Shift+ArrowRight')
    const firstHit = Number(await p.inputValue('#replay-seek'))
    assert(firstHit > 0 && firstHit < 240)
    assert.equal(
      await p.textContent('#replay-who'),
      (i ? names[0] + ' · ' : '') + 'Undertow · 100 HP',
    )
    await p.keyboard.press('Shift+ArrowRight')
    assert.equal(Number(await p.inputValue('#replay-seek')), 240)
    await p.keyboard.press('Shift+ArrowLeft')
    assert.equal(Number(await p.inputValue('#replay-seek')), firstHit)
    assert.equal(await p.getAttribute('#replay-play', 'aria-label'), 'Play')
    const length = Number(await p.getAttribute('#replay-seek', 'max'))
    assert.equal(length, 240)
    if (i) {
      const size = p.viewportSize()
      await p.setViewportSize({ width: 320, height: 530 })
      const clear = await p.evaluate(() => {
        const sight = document.querySelector('#replay-sight').getBoundingClientRect()
        const tools = document.querySelector('#replay-view footer').getBoundingClientRect()
        return tools.top > sight.bottom || tools.bottom < sight.top
      })
      assert(clear, 'Final Play controls must leave the crosshair visible')
      await p.setViewportSize(size)
    }
    const seek = async (t) =>
      p.locator('#replay-seek').evaluate((input, t) => {
        input.value = String(t)
        input.dispatchEvent(new Event('input'))
      }, t)
    for (const n of [0, 1, 0, 1]) {
      await seek(Math.min(length, strokes[n] - last.roundTick + length))
      await p.waitForFunction(() => window.foreground.includes('Undertow'))
      const [x, y, z] = await p.evaluate(() => cameraPose)
      const player = last.players[0]
      assert(Math.hypot(x - player.x, y - player.y - eyeHeight(player), z - player.z) < 0.001)
      if (!i && process.env.DECIDER_PREVIEW)
        await p.screenshot({ path: process.env.DECIDER_PREVIEW + '/duel-' + n + '.jpg' })
    }
    await p.click('#replay-you')
    assert.equal(await p.textContent('#replay-who'), (i ? '' : names[1] + ' · ') + 'Machete · Out')
    await p.waitForFunction(() => window.foreground.includes('Machete'))
    assert.equal(Number(await p.inputValue('#replay-seek')), length)
    assert.equal(await p.evaluate(() => cameraPose[2]), last.players[1].z)
    await p.click('#replay-speed')
    await p.keyboard.press('ArrowLeft')
    assert.equal(Number(await p.inputValue('#replay-seek')), length - 1)
    await p.keyboard.press('Escape')
    await p.waitForSelector('#menu:visible')
    assert(await p.isHidden('#replay-view'))
    assert.equal(await p.evaluate(() => document.activeElement.id), 'open-replay')
    assert.deepEqual(
      await p.evaluate(() => JSON.parse(localStorage.getItem('breakline.wardrobe'))),
      i ? { blade: 'Machete' } : { ring: 'Undertow' },
    )
  }
  await match.ready()
  await until(() => pages.every((p) => p.s.phase === 'countdown'))
  for (const p of pages) assert(await p.isHidden('#open-replay'))
  console.log(
    'Replayed the final two Undertow cuts from both seats, including the crouching victim, backward seeks and rematch',
  )
} finally {
  await match.close()
}
