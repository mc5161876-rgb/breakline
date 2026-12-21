import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { primaryChoices } from '../public/gear-names.js'
import { cycleTicks, duelDefaults, shotTicks, spasCycleTicks } from '../public/duel.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720, { reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  let sockets = 0
  page.on('websocket', () => sockets++)
  await page.goto(url + '/?customize&map=mercato')
  await page.click('[data-tab=Guns]')
  await page.evaluate(async () => {
    const T = await import('/three.js')
    const after = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (...args) {
      const props = this.getObjectByName('Karambit')?.parent
      if (props && this.getObjectByName('Left')) {
        const gun = props.children.find((o) => o.visible)
        const part = (id) => gun.getObjectByName(gun.name + '_' + id)
        window.shown = {
          name: gun.name,
          pose: gun.matrixWorld.toArray(),
          slide: part('Slide')?.position.z,
          mag: part('Mag')?.position.y,
          pump: part('Pump')?.position.z,
          shell: part('Shell')?.visible,
          round: part('Mag')?.visible,
          flash: props.parent.children.some((o) => o.isSprite && o.visible),
          tick: +document.querySelector('#watch-seek').value,
        }
      }
      after.apply(this, args)
    }
    const clips = (window.clips = [])
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    const sources = new WeakMap()
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (document.querySelector('#watch-view[data-firearm]:not([hidden],[data-locker])')) {
        const clip = { rate: this.playbackRate.value }
        clips.push(clip)
        sources.set(this, clip)
      }
      return start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const clip = sources.get(this)
      if (clip) clip.stopped = true
      return stop.apply(this, args)
    }
  })
  const frame = () =>
    page.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(() => ok(window.shown))),
        ),
    )
  const seek = async (t) => {
    await page.locator('#watch-seek').fill(String(t))
    return frame()
  }
  const action = async (label) => {
    await page.click('[data-action=' + label + ']')
    await page.waitForSelector('[data-action=' + label + '][aria-current=true]')
    return frame()
  }
  const select = async (gun) => {
    await page.selectOption('#locker-gun', gun)
    await page.click('#locker-preview')
    await page.waitForSelector('[data-action=Inspect][aria-current=true]')
    return frame()
  }
  for (const gun of [...primaryChoices, 'Cove']) {
    const study = await select(gun)
    assert.equal(study.name, gun)
    assert.equal(await page.locator('[data-action=Swing]').count(), 0)
    const shot = await action('Shoot')
    assert.equal(shot.name, gun)
    assert(shot.flash, gun + ' missing flash')
    assert.notDeepEqual(shot.pose, study.pose)
    const gap = shotTicks(duelDefaults, gun)
    if (gun === 'Surge' || gun === 'Swift' || gun === 'Cove') {
      for (const n of [1, 2, 3])
        assert.equal(
          (await seek(shot.tick + gap * n)).flash,
          n < 3 || gun === 'Swift',
          gun + ' shot ' + n,
        )
    }
    if (gun === 'Spas')
      assert((await seek(shot.tick + Math.round(0.34 * spasCycleTicks))).pump > 0.7)
    if (gun === 'Ridge' || gun === 'Quarry')
      assert((await seek(shot.tick + cycleTicks / 2)).slide > 0.65)
    if (gun === 'Cove') assert((await seek(shot.tick + 2)).slide > 0.2)
    const loading = await action('Reload')
    assert(!loading.flash)
    if (gun === 'Spas') assert(loading.shell)
    else if (gun === 'Lever') assert(loading.round)
    else assert(loading.mag < -0.8, gun + ' magazine not removed')
    assert.deepEqual((await seek(shot.tick)).pose, shot.pose, gun + ' reverse seek')
    assert.deepEqual(await seek(loading.tick), loading, gun + ' reload seek')
    assert.deepEqual(await action('Inspect'), study, gun + ' stale moving parts')
    await page.click('#watch-close')
  }

  await select('Surge')
  const first = (await action('Shoot')).tick
  const clips = () => page.evaluate(() => window.clips)
  assert.deepEqual(await clips(), [], 'Scrubbing was audible')
  await page.click('#watch-speed')
  await page.click('#watch-repeat')
  await page.waitForFunction((t) => +document.querySelector('#watch-seek').value > t + 12, first)
  await page.click('#watch-play')
  const played = await clips()
  assert(
    played.some((c) => c.rate === 0.5),
    'Half speed firing',
  )
  assert(
    played.some((c) => c.stopped),
    'Pause left a firing cue running',
  )
  await page.click('#watch-audio')
  const count = (await clips()).length
  await page.click('#watch-repeat')
  await page.waitForFunction((t) => +document.querySelector('#watch-seek').value > t + 6, first)
  assert.equal((await clips()).length, count, 'Muted replay made sound')
  await page.click('#watch-play')

  for (const [width, height] of [
    [320, 300],
    [320, 568],
    [360, 480],
    [390, 390],
    [390, 844],
    [459, 320],
    [460, 320],
    [568, 320],
    [768, 1024],
    [860, 540],
    [960, 375],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await action('Reload')
    const overlap = await page.locator('#watch-view').evaluate((root) => {
      const controls = [...root.querySelectorAll('button,select,input,.watch-caption')]
      return controls
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.width > 0 &&
            (r.left < 0 ||
              r.right > innerWidth + 0.5 ||
              r.bottom > innerHeight / 2 ||
              el.scrollWidth > el.clientWidth + 1)
          )
        })
        .map((el) => el.dataset.action || el.id || el.className)
    })
    assert.deepEqual(overlap, [], 'Clipped controls at ' + width)
  }
  await action('Inspect')
  await page.click('#watch-audio')
  await page.click('#watch-repeat')
  await page.waitForFunction((n) => window.clips.length > n, count)
  await page.click('#watch-close')
  assert((await clips()).at(-1).stopped, 'Returning to the Locker left an inspection running')
  assert.equal(await page.inputValue('#locker-gun'), 'Surge')
  assert.equal(sockets, 0, 'Preview opened a room')
  console.log('All player guns passed preview firing, reload, scrub, audio and compact controls')
} finally {
  await done()
}
