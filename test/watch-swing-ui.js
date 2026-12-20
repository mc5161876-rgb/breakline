import assert from 'node:assert/strict'
import { strikeTick, swingTicks } from '../public/duel.js'
import { blades } from '../public/blade-catalog.js'
import { observeWardrobe } from './wardrobe-view.js'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
const capture = process.env.SWING_REVIEW
try {
  const page = await tab(1280, 800, { reducedMotion: 'reduce' })
  page.setDefaultTimeout(15000)
  let sockets = 0
  page.on('websocket', () => sockets++)
  await page.addInitScript(() => {
    const strokes = (window.strokes = [])
    const pan = AudioContext.prototype.createStereoPanner
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    const sources = new WeakMap()
    let ramps
    AudioContext.prototype.createStereoPanner = function (...args) {
      const panner = pan.apply(this, args)
      const ramp = panner.pan.linearRampToValueAtTime
      const points = (ramps = [])
      panner.pan.linearRampToValueAtTime = function (value, at) {
        points.push([value, at])
        return ramp.call(this, value, at)
      }
      return panner
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (ramps?.length && !document.querySelector('#watch-view')?.hidden) {
        const stroke = {
          ramps,
          offset: args[1],
          rate: this.playbackRate.value,
          tick: +document.querySelector('#watch-seek').value,
        }
        strokes.push(stroke)
        sources.set(this, stroke)
      }
      return start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (sources.has(this)) sources.get(this).stopped = true
      return stop.apply(this, args)
    }
  })
  await page.goto(url + '/?customize&map=mercato')
  await page.click('[data-tab=Blades]')
  await observeWardrobe(page)
  const seek = page.locator('#watch-seek')
  async function swing() {
    await page.click('[data-action=Swing]')
    await page.waitForSelector('[data-action=Swing][aria-current=true]')
  }
  const audio = () => page.evaluate(() => window.strokes)
  const maxDifference = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
  const read = (key = 'hands') =>
    page.evaluate(
      (key) =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(window[key]))),
        ),
      key,
    )
  async function pose(at, key) {
    await seek.fill(String(at))
    return read(key)
  }
  let first
  for (const { id, curved } of blades) {
    await page.click(`[data-field="${curved ? 'ring' : 'blade'}"][data-option="${id}"]`)
    await page.click('#locker-preview')
    assert(await page.isHidden('#watch-angles'))
    await swing()
    first = Number(await seek.inputValue()) - strikeTick
    const samples = []
    for (const i of [0, 1, 2, 3, 0]) {
      const frame = await pose(first + i * swingTicks + strikeTick + 5)
      assert.equal(frame.item, id)
      assert.equal(frame.secondHand, id === 'Undertow' || id === 'Shear')
      assert.ok(frame.pose.every(Number.isFinite))
      samples.push(frame.pose)
      if (capture && samples.length <= 2)
        await page.screenshot({ path: capture + '/' + id + '-' + i + '.jpg' })
    }
    assert(maxDifference(samples[0], samples[1]) > 0.01, id + ' alternate')
    assert(maxDifference(samples[1], samples[3]) < 1e-6, id + ' reverse')
    assert(maxDifference(samples[0], samples[4]) < 1e-6, id + ' seek back')
    assert.equal(await page.getAttribute('#watch-repeat', 'aria-label'), 'Replay swings')
    const frame = await seek.inputValue()
    await page.click('#watch-angle')
    assert.equal(await seek.inputValue(), frame)
    assert.equal(await page.getAttribute('#watch-play', 'aria-label'), 'Play')
    const outside = []
    for (const i of [0, 3, 2, 1, 0]) {
      const body = await pose(first + i * swingTicks + strikeTick + 5, 'subject')
      assert.equal(body.item, id)
      assert.equal(body.armed, true)
      assert.equal(body.secondHand, id === 'Undertow' || id === 'Shear')
      assert(body.pose.every(Number.isFinite))
      outside.push(body.pose)
    }
    assert(maxDifference(outside[0], outside[1]) > 0.01, id + ' angle alternate')
    assert.deepEqual(outside[1], outside[3], id + ' angle reverse')
    assert.deepEqual(outside[0], outside[4], id + ' angle seek back')
    if (id === 'Undertow') {
      const pad = await page.locator('#watch-turn').boundingBox()
      const x = pad.x + pad.width / 2,
        y = pad.y + pad.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 90, y)
      await page.mouse.up()
      const rotated = (await read('subject')).pose
      assert(maxDifference(rotated, outside[0]) > 0.01)
      await page.press('#watch-turn', 'ArrowRight')
      assert(maxDifference((await read('subject')).pose, rotated) > 0.01)
      await page.press('#watch-turn', 'Home')
      assert.deepEqual((await read('subject')).pose, outside[0])
      assert.equal(await seek.inputValue(), frame)
    }
    await page.click('#watch-hand')
    assert.deepEqual((await read()).pose, samples[0], id + ' changed in hand')
    assert.equal(await seek.inputValue(), frame)
    await page.click('#watch-close')
  }
  assert.equal((await audio()).length, 0, 'scrubbing while paused must be silent')
  await page.click('[data-field=ring][data-option=Shear]')
  await page.click('#locker-preview')
  await swing()
  await page.click('#watch-repeat')
  // Camera cuts during a pass must not restart its sound or the stroke.
  await page.waitForFunction(() => window.strokes.length >= 1)
  await page.click('#watch-angle')
  await page.waitForFunction(() => window.strokes.length >= 2)
  await page.click('#watch-hand')
  await page.waitForFunction(() => window.strokes.length >= 4)
  await page.click('#watch-play')
  const strikes = await audio()
  assert.equal(strikes.length, 4)
  for (const [i, cut] of strikes.entries()) {
    assert.equal(cut.rate, 1)
    assert(Math.abs(cut.ramps[0][0] - (i % 2 ? -0.39 : 0.39)) < 1e-4)
    assert(Math.abs(cut.tick - first - i * swingTicks - cut.offset * 60) < 1.01)
  }
  await page.locator('#watch-tempo').fill('0.25')
  await page.click('#watch-angle')
  assert.equal(await page.inputValue('#watch-tempo'), '0.25')
  await pose(first + swingTicks + 12, 'subject')
  await page.click('#watch-play')
  await page.waitForFunction(() => window.strokes.length > 4)
  const resumed = (await audio())[4]
  assert.equal(resumed.rate, 0.25)
  assert(Math.abs(resumed.offset - 0.2) < 0.04)
  // Contact and the return to center must follow the same pan curve,
  // stretched over the chosen playback speed and starting mid-stroke.
  const normal = strikes[1].ramps.slice(-3)
  assert.equal(resumed.ramps.length, normal.length)
  for (const [i, [pan, at]] of normal.entries()) {
    const [current, time] = resumed.ramps[i]
    assert(Math.abs(current - pan) < 1e-4)
    assert(Math.abs(time - resumed.ramps[0][1] - (at - normal[0][1]) / resumed.rate) < 1e-4)
  }
  await page.click('#watch-audio')
  const muted = await audio()
  assert(muted.at(-1).stopped)
  await page.click('#watch-repeat')
  await page.waitForFunction((t) => +document.querySelector('#watch-seek').value > t, first + 4)
  assert.equal((await audio()).length, muted.length)
  await page.click('#watch-audio')
  await page.waitForFunction((n) => window.strokes.length > n, muted.length)
  await page.click('#watch-close')
  assert((await audio()).at(-1).stopped)
  await page.click('#locker-preview')
  await page.selectOption('#watch-camera', 'gun')
  assert.equal(await page.locator('[data-action=Swing]').count(), 0)
  assert(await page.isHidden('#watch-turn'))
  await page.selectOption('#watch-camera', 'pov')
  await swing()
  await page.locator('#watch-tempo').fill('0.75')
  for (const [width, height] of [
    [320, 280],
    [320, 568],
    [390, 844],
    [460, 320],
    [480, 320],
    [640, 360],
    [641, 470],
    [768, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    for (const outside of [true, false]) {
      await page.click(outside ? '#watch-angle' : '#watch-hand')
      await pose(first + strikeTick, outside ? 'subject' : 'hands')
      const clipped = await page.locator('#watch-view').evaluate((root) =>
        [...root.querySelectorAll('button,select,input,.watch-caption')]
          .filter((el) => {
            const box = el.getBoundingClientRect()
            return (
              box.width &&
              (box.left < 0 ||
                box.right > innerWidth ||
                box.top < 0 ||
                box.bottom > innerHeight ||
                el.scrollWidth > el.clientWidth + 1 ||
                !el.contains(
                  document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
                ))
            )
          })
          .map((el) => el.id || el.textContent),
      )
      assert.deepEqual(clipped, [], width + ' × ' + height)
      assert.equal(await page.isVisible('#watch-turn'), outside)
      assert.equal(await page.inputValue('#watch-tempo'), '0.75')
      if (capture)
        await page.screenshot({ path: capture + (outside ? '/angle-' : '/view-') + width + '.jpg' })
    }
  }
  await page.keyboard.press('Escape')
  await page.click('#locker-back')
  assert.equal(await page.evaluate(() => localStorage.getItem('breakline.wardrobe')), null)
  await page.goto(url + '/?watch&swing&map=summit')
  await page.waitForSelector('[data-action=Swing][aria-current=true]')
  assert.equal(await page.inputValue('#watch-camera'), 'pov')
  assert.equal(await seek.inputValue(), String(first + strikeTick))
  assert.equal(await page.getAttribute('#watch-play', 'aria-label'), 'Play')
  await page.goto(url + '/?watch&swing=Undertow&map=oilrig')
  await page.waitForSelector('[data-action=Swing][aria-current=true]')
  assert.equal(await page.inputValue('#watch-camera'), 'Undertow')
  await observeWardrobe(page)
  await page.locator('#watch-tempo').fill('0.25')
  const held = first + swingTicks + strikeTick + 4
  assert.equal((await pose(held)).item, 'Undertow')
  // Let the named link wrap at normal speed. It must return to the
  // opening cut, never the flourish in the inspect chapter.
  await page.locator('#watch-tempo').fill('1')
  await pose(Number(await seek.getAttribute('max')) - 2)
  await page.click('#watch-play')
  await page.waitForFunction(
    (start) => +document.querySelector('#watch-seek').value < start + 60,
    first,
  )
  assert(Number(await seek.inputValue()) >= first)
  await page.locator('#watch-tempo').fill('0.25')
  await pose(held)
  await page.click('#watch-angle')
  for (const { id } of blades) {
    await page.selectOption('#watch-camera', id)
    await page.waitForFunction((name) => window.subject?.item === name, id)
    assert.equal(await seek.inputValue(), String(held))
    assert.equal(await page.getAttribute('#watch-angle', 'aria-pressed'), 'true')
    assert.equal(await page.inputValue('#watch-tempo'), '0.25')
  }
  await page.click('#watch-hand')
  for (const { id } of blades) {
    await page.selectOption('#watch-camera', id)
    await page.waitForFunction((name) => window.hands.item === name, id)
    assert.equal(await seek.inputValue(), String(held))
    assert.equal(await page.locator('#watch-tempo').inputValue(), '0.25')
    assert.equal(await page.getAttribute('#watch-play', 'aria-label'), 'Play')
  }
  await page.click('#watch-close')
  await page.click('#customize')
  await page.click('[data-tab=Blades]')
  for (const [field, expected] of [
    ['blade', 'Knife'],
    ['ring', 'Karambit'],
  ]) {
    assert.equal(
      await page.getAttribute('[data-field=' + field + '][aria-pressed=true]', 'data-option'),
      expected,
    )
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('breakline.wardrobe')), null)
  for (const [name, expected] of [
    ['sabRe', 'Sabre'],
    ['unknown', 'pov'],
  ]) {
    await page.goto(url + '/?watch&inspect=' + name + '&map=vault')
    await page.waitForSelector('[data-action=Inspect][aria-current=true]')
    assert.equal(await page.inputValue('#watch-camera'), expected)
    if (expected === 'Sabre') {
      await pose(first - 3)
      await page.click('#watch-play')
      await page.waitForFunction(
        (start) => +document.querySelector('#watch-seek').value < start - 100,
        first,
      )
      assert.equal(await page.getAttribute('[data-action=Inspect]', 'aria-current'), 'true')
      await page.click('[data-action=Swing]')
      await page.waitForSelector('[data-action=Swing][aria-current=true]')
    }
  }
  assert.equal(sockets, 0)
  console.log(
    'Swing passed every blade, both cameras, all four strokes, reverse seeking, stereo, quarter speed, mute, close and compact controls.',
  )
} finally {
  await done()
}
