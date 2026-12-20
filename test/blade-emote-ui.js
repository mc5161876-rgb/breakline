import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { strikeTick, swingTicks } from '../public/duel.js'
import { dt } from '../public/arena.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(960, 560)
  page.setDefaultTimeout(9000)
  const requests = []
  let player
  page.on('websocket', (ws) => {
    ws.on('framesent', ({ payload }) => {
      const cmd = JSON.parse(payload)
      if (cmd.type === 'move') requests.push(cmd)
    })
    ws.on('framereceived', ({ payload }) => {
      const snap = JSON.parse(payload)
      if (snap.type === 'state') player = snap.players[0]
    })
  })
  await page.addInitScript(() => {
    localStorage.setItem('breakline.wardrobe', JSON.stringify({ ring: 'Undertow' }))
    // Watch actual sources to verify the inspect track is faded and
    // that each accepted cut produces only one pass, even after a dance.
    const proto = AudioBufferSourceNode.prototype
    const start = proto.start,
      stop = proto.stop
    const samples = new WeakMap()
    window.clips = []
    proto.start = function (...a) {
      const duration = this.buffer?.duration
      if (!this.loop && duration) {
        const event = { duration }
        clips.push(event)
        samples.set(this, event)
      }
      return start.apply(this, a)
    }
    proto.stop = function (...a) {
      if (samples.has(this)) samples.get(this).stopped = true
      return stop.apply(this, a)
    }
  })
  await page.goto(url + '/?map=spillway&free')
  await page.click('#action')
  await page.waitForSelector('#invite:visible')
  await page.click('#action')
  await page.waitForSelector('#hud:visible')
  await page.evaluate(async () => {
    const { Scene } = await import('./three.js')
    const after = Scene.prototype.onAfterRender
    window.strokes = []
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (scene.background) {
        const avatar = scene.children.find(
          (o) => o.visible && o.getObjectByName('RivalLooks')?.visible === false,
        )
        window.third = !!avatar
        if (avatar)
          avatar.traverseVisible((obj) => {
            if (['Undertow tether', 'Undertow left', 'Undertow'].includes(obj.name))
              window.leaked = true
          })
      }
      if (scene.getObjectByName('Free')) {
        scene.traverseVisible((obj) => {
          if (obj.name === 'Cut reflection')
            strokes.push(obj.parent.name === 'Paired arm' ? 'left' : 'right')
        })
      }
      after.call(this, renderer, scene, camera, ...args)
    }
  })
  const key = (k) => page.keyboard.press(k)
  const dancer = async (on) => {
    await until(() => !!player?.emote === on && !player?.emoteRecovery)
    await page.waitForFunction((on) => window.third === on, on)
  }
  const strike = async (hand) => {
    await page.evaluate(() => {
      window.strokes = []
    })
    await key('j')
    await until(() => player.swing > 0)
    await until(() => !player.swing)
    assert.deepEqual(await page.evaluate(() => [...new Set(strokes)]), [hand])
  }
  await key('3')
  await until(() => player?.knife && player.karambit)
  await page.waitForFunction(() => document.getElementById('world').dataset.look === 'Undertow')
  await page.evaluate(() => {
    clips.length = 0
  })
  await key('j')
  await until(() => player.swing > swingTicks * 0.6)
  await key('g')
  await until(() => !player.swing)
  assert(!player.emote)
  assert.deepEqual(
    await page.evaluate(() => [...new Set(strokes)]),
    ['right'],
    'Emote swallowed an active swipe',
  )
  assert(
    !requests.some((cmd) => cmd.emote === 'griddy'),
    'Requested a dance in the middle of an attack',
  )

  await key('i')
  await page.waitForFunction(() => clips.some((c) => c.duration > 4 && !c.stopped))
  await key('g')
  await dancer(true)
  assert(
    await page.evaluate(() => clips.some((c) => c.duration > 4 && c.stopped)),
    'Inspect audio survived the dance',
  )
  await key('g')
  await dancer(false)
  await strike('left')

  await key('g')
  await dancer(true)
  await key('j')
  await dancer(false)
  assert(!player.swing, 'cancelling the emote started a cut')
  await strike('right')

  await key('g')
  await dancer(true)
  await key('6')
  await dancer(false)
  assert(player.karambit, 'cancelling the emote switched blades')
  await key('6')
  await until(() => player.knife && !player.karambit)
  await key('3')
  await until(() => player.knife && player.karambit)
  await strike('right')
  assert(!(await page.evaluate(() => window.leaked)), 'Visible blade on unarmed dancer')
  assert.equal(requests.filter((cmd) => cmd.swing).length, 4)
  const clips = await page.evaluate(() => window.clips)
  const length = strikeTick * dt + 0.382
  assert.equal(
    clips.filter((c) => Math.abs(c.duration - length) < 0.001).length,
    4,
    JSON.stringify(clips),
  )
  console.log('Dancing preserved blade timing, camera, hand alternation and isolated audio')
} finally {
  await done()
}
