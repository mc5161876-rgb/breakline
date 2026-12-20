import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { TeamPractice } from '../team-practice.js'
import { Game } from '../game.js'
import { until } from './match-fixture.js'
import { crouchBit, eyeHeight } from '../public/stance.js'
import { magnification, verticalField } from '../public/focus.js'

const { url, tab, done } = await setup({ friends: true })
const tick = TeamPractice.prototype.tick
let game
TeamPractice.prototype.tick = function () {
  game = this
  if (this.phase === 'live') this.agents = []
  tick.call(this)
}

async function check(touch) {
  game = null
  const page = touch
    ? await tab(390, 844, { isMobile: true, hasTouch: true })
    : await tab(1440, 810)
  const click = (selector) => (touch ? page.tap(selector) : page.click(selector))
  const shot = async (id) => {
    if (process.env.SIGNAL_PREVIEW)
      await page.screenshot({
        path: process.env.SIGNAL_PREVIEW + '/follow-' + id + '.jpg',
        quality: 94,
      })
  }
  const chosen = (seat) => page.waitForSelector('#spectating[data-seat="' + seat + '"]:visible')
  let sent = 0
  page.on('websocket', (ws) =>
    ws.on('framesent', ({ payload }) => {
      const msg = JSON.parse(payload)
      if (['appearance', 'move', 'cosmetics'].includes(msg.type)) sent++
    }),
  )
  page.setDefaultTimeout(18000)
  await page.goto(url + '?map=mercato&training=team&free')
  await click('[data-team="4"]')
  await click('[data-series="1"]')
  await click('#train-go')
  await click('#pick-confirm')
  await until(() => game?.phase === 'live')
  const look = () =>
    page.evaluate(() => {
      const { character, primary, look } = document.querySelector('#world').dataset
      return [
        character,
        primary,
        look,
        localStorage.getItem('breakline.loadout'),
        localStorage.getItem('breakline.wardrobe'),
      ]
    })
  const kit = await look()
  await page.evaluate(async () => {
    const { Scene } = await import('./three.js')
    const before = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (renderer.domElement.id === 'world') {
        if (this.fog) {
          window.worldEye = camera.position.toArray()
          window.worldZoom = camera.fov
          window.zoomTrail?.push(camera.fov)
          window.crowd = this.children.filter((o) => o.name.startsWith('Seat ')).map((o) => o.name)
        } else {
          window.held = []
          this.traverseVisible((o) => {
            if (o.name) window.held.push(o.name)
          })
        }
      }
      before.call(this, renderer, scene, camera, ...args)
    }
  })
  const load = (i, options) =>
    Game.prototype.input.call(game, i, {
      type: 'move',
      epoch: game.epoch,
      seq: game.players[i].seq + 1,
      yaw: game.players[i].yaw,
      pitch: -0.06,
      k: 0,
      ...options,
    })
  const out = (i, owner) => {
    game.damage(i, 100, false, owner)
    game.players[i].fatal = { zone: 'body', weapon: 'Delta', owner }
  }
  Object.assign(game.appearance[4], { ring: 'Undertow' })
  Object.assign(game.appearance[6], { style: 'Ridge' })
  game.names[4] = 'Alphabet_9912345'
  load(4, { knife: true, karambit: true, k: crouchBit })
  load(6, { scoped: true })
  out(0, 3)
  await chosen(2)
  const find = async (seat) => {
    await chosen(seat)
    const q = game.players[seat]
    await page.waitForFunction(
      ([x, y, z, i]) =>
        window.worldEye &&
        Math.hypot(worldEye[0] - x, worldEye[1] - y, worldEye[2] - z) < 0.02 &&
        crowd.length === 7 &&
        !crowd.includes('Seat ' + i),
      [q.x, q.y + eyeHeight(q), q.z, seat],
    )
  }
  await find(2)
  await page.waitForFunction(() => document.getElementById('damage').style.opacity === '0')
  await shot(touch ? 'touch' : 'start')
  const before = sent
  if (touch) await click('#follow-next')
  else await page.mouse.click(680, 450)
  await find(4)
  await page.waitForFunction(() => window.held?.includes('Undertow'))
  assert.match(await page.textContent('#follow-gear'), /Undertow · 100 HP · Crouched/i)
  if (touch) {
    for (const [w, h] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [390, 844],
    ]) {
      await page.setViewportSize({ width: w, height: h })
      await page.waitForTimeout(50)
      await shot('narrow-' + w)
      const spill = await page.evaluate(() => {
        const row = document.getElementById('spectating')
        const box = row.getBoundingClientRect()
        const line = document.getElementById('follow-gear')
        return (
          box.left < 0 ||
          box.right > innerWidth + 0.5 ||
          box.bottom > innerHeight + 0.5 ||
          line.scrollWidth > line.clientWidth + 1
        )
      })
      assert(!spill, 'teammate strip shifted at ' + w)
    }
  } else {
    load(4, { knife: true, karambit: true, k: crouchBit, swing: true })
    await until(() => game.players[4].swing > 0)
    await page.waitForTimeout(222)
    await shot('swing')
  }
  if (touch) await click('#follow-next')
  else await page.keyboard.press('j')
  await find(6)
  await page.waitForSelector('#follow-lens:visible')
  await page.waitForFunction(
    (f) => Math.abs(window.worldZoom - f) < 0.01,
    verticalField(magnification),
  )
  game.damage(6, 35, false, 7)
  await page.waitForFunction(
    () =>
      document.getElementById('follow-gear').textContent.includes('65 HP') &&
      +document.getElementById('damage').style.opacity > 0 &&
      +document.getElementById('damage').style.opacity < 0.08,
  )
  await shot(touch ? 'touch-scope' : 'scope')
  await page.evaluate(() => (window.zoomTrail = []))
  load(6, { scoped: false })
  await page.waitForSelector('#follow-lens:visible', { state: 'hidden' })
  await page.waitForFunction((f) => Math.abs(window.worldZoom - f) < 0.01, verticalField(1))
  load(6, { scoped: true })
  await page.waitForFunction(
    (f) => Math.abs(window.worldZoom - f) < 0.01,
    verticalField(magnification),
  )
  const samples = await page.evaluate(() => window.zoomTrail)
  assert(
    samples.every((f) => f >= verticalField(magnification) - 0.01 && f <= verticalField(1) + 0.01),
  )
  if (touch) await click('#follow-prev')
  else await page.mouse.click(680, 450, { button: 'right' })
  await find(4)
  await page.waitForFunction(() => document.getElementById('damage').style.opacity === '0')
  assert(await page.isHidden('#follow-lens'))
  assert.equal(sent, before)
  out(4, 5)
  await find(2)
  out(2, 1)
  await find(6)
  assert(await page.isHidden('#follow-next'))
  assert(await page.isHidden('#follow-prev'))
  for (const id of [3, 5, 1, 7]) out(id, 6)
  await page.waitForSelector('#open-replay:visible')
  assert(await page.isHidden('#follow-lens'))
  assert(await page.isHidden('#spectating'))
  assert.deepEqual(await look(), kit)
  await click('#open-replay')
  await page.waitForSelector('#replay-view:not([hidden])')
  await click('#replay-close')
  await click('#action')
  await page.waitForSelector('#round-picker:visible')
  assert(await page.isHidden('#spectating'))
  await click('#pick-confirm')
  await until(() => game?.phase === 'live')
  await page.waitForSelector('#hud:visible')
  assert.deepEqual(await look(), kit)
  await page.close()
  console.log(
    touch ? 'Touch' : 'Desktop',
    'camera cycles only living allies, follows stance, knife and zoom and restores kit',
  )
}
try {
  await check(false)
  await check(true)
} finally {
  TeamPractice.prototype.tick = tick
  await done()
}
