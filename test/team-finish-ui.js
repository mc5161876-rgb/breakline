import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { Game } from '../game.js'
import { TeamPractice } from '../team-practice.js'
import { crouchBit, eyeHeight } from '../public/stance.js'

const { url, tab, done } = await setup({ friends: true })
const tick = TeamPractice.prototype.tick
let game
TeamPractice.prototype.tick = function () {
  game = this
  if (this.phase === 'live') this.agents = []
  tick.call(this)
}

try {
  const p = await tab(1280, 720, { reducedMotion: 'reduce' })
  p.setDefaultTimeout(17000)
  const capture = async (key) => {
    if (process.env.DECIDER_PREVIEW)
      await p.screenshot({
        path: process.env.DECIDER_PREVIEW + '/finish-' + key + '.jpg',
        quality: 93,
      })
  }
  await p.addInitScript(() => {
    const text = CanvasRenderingContext2D.prototype.fillText
    window.titles = []
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      if (typeof label === 'string' && label.includes(' POV   /   ')) titles.push(label)
      return text.call(this, label, ...args)
    }
  })
  await p.goto(url + '?map=spillway&free&training=team')
  await p.click('[data-team="4"]')
  await p.click('[data-series="1"]')
  await p.click('#train-go')
  await p.click('#pick-confirm')
  await until(() => game?.phase === 'live')
  const hit = (victim, owner) => {
    game.damage(victim, 100, false, owner)
    game.players[victim].fatal = { owner, zone: 'body', weapon: 'Delta' }
  }
  // The viewer goes down first. Other casualties also pre-date the last fight.
  for (const id of [0, 2, 1, 3, 4, 7]) hit(id, id ^ 1)
  const blue = game.players[6],
    red = game.players[5]
  Object.assign(blue, { x: 0, y: 0, z: 7, yaw: 0, pitch: 0 })
  Object.assign(red, { x: 0, y: 0, z: 4.2, yaw: Math.PI, pitch: 0 })
  await p.waitForSelector('#spectating:visible')
  assert(await p.isHidden('#open-replay'))
  const now = game.roundTick
  const strike = () => {
    Game.prototype.input.call(game, 6, {
      type: 'move',
      epoch: game.epoch,
      seq: blue.seq + 1,
      k: crouchBit,
      yaw: 0,
      pitch: 0,
      fire: true,
    })
  }
  const duck = () =>
    Game.prototype.input.call(game, 6, {
      type: 'move',
      epoch: game.epoch,
      seq: blue.seq + 1,
      k: crouchBit,
      yaw: 0,
      pitch: 0,
    })
  duck()
  await until(() => game.roundTick - now > 29)
  assert.equal(blue.crouch, 1)
  // One actual volley from the last survivor. Both POV seats are non-local.
  red.hp = 1
  strike()
  await until(() => game.phase === 'match')
  assert.equal(red.fatal.owner, 6)
  await p.waitForSelector('#open-replay:visible')
  await capture('menu')
  await p.click('#open-replay')
  await p.waitForSelector('#replay-view:not([hidden])')
  await p.evaluate(async () => {
    const { Scene } = await import('./three.js')
    const after = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (renderer.domElement.id === 'world' && this.fog) {
        window.xyz = camera.position.toArray()
        window.crowd = this.children.filter((o) => o.name.startsWith('Seat ')).map((o) => o.name)
      }
      after.call(this, renderer, scene, camera, ...args)
    }
  })
  const length = Number(await p.getAttribute('#replay-seek', 'max'))
  const seek = async (t) =>
    p.locator('#replay-seek').evaluate((el, t) => {
      el.value = String(t)
      el.dispatchEvent(new Event('input'))
    }, t)
  const point = async (seat, body) => {
    const [x, y, z] = await p.evaluate(() => window.xyz)
    assert(Math.hypot(x - body.x, y - body.y - eyeHeight(body), z - body.z) < 0.001)
    const crowd = await p.evaluate(() => window.crowd)
    assert.equal(crowd.length, 7)
    assert(!crowd.includes('Seat ' + seat))
  }
  await seek(length)
  await point(6, blue)
  assert.equal(await p.textContent('#replay-bot'), 'Alpha 4')
  assert.equal(await p.textContent('#replay-you'), 'Bravo 3')
  assert.match(await p.textContent('#replay-who'), /Bot Pike/)
  await capture('alpha')
  await p.click('#replay-you')
  await point(5, red)
  assert.match(await p.textContent('#replay-who'), /Bot Peregrine/)
  await capture('bravo')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1024, 620],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(80)
    await capture('final-' + width)
    const bad = await p.evaluate(() => {
      const panel = document.getElementById('replay-view')
      const nodes = [
        ...panel.querySelectorAll(
          'button, #replay-sight, #replay-seek, #replay-who, #replay-clock',
        ),
      ].filter((node) => node.getClientRects().length)
      const issues = []
      for (const [i, node] of nodes.entries()) {
        const a = node.getBoundingClientRect()
        if (
          a.left < 0 ||
          a.right > innerWidth + 1 ||
          a.bottom > innerHeight + 1 ||
          node.scrollWidth > node.clientWidth + 1
        )
          issues.push(node.id + ' overflow')
        for (const peer of nodes.slice(i + 1)) {
          const b = peer.getBoundingClientRect()
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            issues.push(node.id + ' over ' + peer.id)
        }
      }
      return issues
    })
    assert.deepEqual(bad, [], width + ' ' + bad.join(', '))
  }
  await p.waitForSelector('#replay-save:enabled')
  await p.click('#replay-speed')
  const [movie] = await Promise.all([p.waitForEvent('download'), p.click('#replay-save')])
  assert.match(movie.suggestedFilename(), /^Breakline-Bravo-3-spillway-replay\.(webm|mp4)$/)
  assert.equal(await movie.failure(), null)
  if (process.env.DECIDER_PREVIEW)
    await movie.saveAs(process.env.DECIDER_PREVIEW + '/' + movie.suggestedFilename())
  const titles = await p.evaluate(() => window.titles)
  assert(titles.length > 4)
  assert(titles.every((t) => t === 'BRAVO 3 POV   /   SPILLWAY   /   1×'))
  await p.click('#replay-close')
  await p.click('#open-scores')
  await p.waitForSelector('#match-scores[data-final]:visible')
  await p.click('#match-scores button')
  await p.click('#action')
  await p.waitForSelector('#round-picker:visible')
  assert(await p.isHidden('#open-replay'))
  console.log(
    '4v4 final play follows the correct pair, retains seven actors, exports by seat and returns to the result',
  )
} finally {
  TeamPractice.prototype.tick = tick
  await done()
}
