import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { maps } from '../public/maps.js'
import { viewsFor, overview } from '../public/views.js'
import { aerialStart, aerialView } from '../public/arena-aerial.js'
import { arenaNotes } from '../public/arena-notes.js'

const { url, tab, done } = await setup({ friends: true })
const tour = '#arena-tour[open]'
let sockets = 0,
  count = 0,
  pinsChecked = 0
async function above(p, m) {
  const { width, height } = p.viewportSize()
  const pose = aerialView(m, aerialStart(m.id), width / height)
  await camera(p, pose)
  await p.waitForSelector('#tour-pins:visible')
  assert.equal(await p.getAttribute('#tour-aerial', 'aria-pressed'), 'true')
  assert.equal(await p.textContent('#tour-drag'), 'Drag to orbit')
  const pins = await p.evaluate(() =>
    Array.from(document.querySelectorAll('#tour-pins button'), (b) => {
      const r = b.getBoundingClientRect()
      const center = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return {
        name: b.title,
        reachable:
          center === b &&
          r.width >= 28 &&
          r.height >= 28 &&
          r.left >= 0 &&
          r.top >= 0 &&
          r.right <= innerWidth &&
          r.bottom <= innerHeight,
      }
    }),
  )
  assert.deepEqual(
    pins.map((b) => b.name),
    viewsFor(m.id).map((v) => v.name),
  )
  assert.deepEqual(
    pins.filter((b) => !b.reachable),
    [],
    m.id + ' aerial pins ' + width + 'x' + height,
  )
  pinsChecked += pins.length
  return pose
}

async function camera(p, expected) {
  await p.waitForFunction(
    (v) =>
      (!v.aerial || Math.abs(window.observed?.fov - v.fov) < 0.0001) &&
      ['x', 'y', 'z', 'yaw', 'pitch'].every((k) => Math.abs(window.observed?.[k] - v[k]) < 0.0001),
    expected,
  )
}
async function readout(p, m, i) {
  const v = i ? viewsFor(m.id)[i - 1] : overview(m.id)
  await camera(p, v)
  assert.equal(await p.textContent('#tour-name'), i ? v.name : m.name)
  assert.equal(await p.textContent('#tour-note'), arenaNotes[m.id][i])
  assert.equal(
    await p.locator('#tour-stops [aria-current=step]').textContent(),
    i ? String(i) : 'All',
  )
  assert(await p.locator('#tour-reset').isHidden())
  const clipped = await p.evaluate(() => {
    const ids = [
      'tour-map',
      'tour-level',
      'tour-count',
      'tour-name',
      'tour-note',
      'tour-pan',
      'tour-prev',
      'tour-next',
      'tour-help',
      'tour-exit',
      'tour-size',
    ]
    const box = (id) => document.getElementById(id).getBoundingClientRect()
    const issues = ids.filter(
      (id) =>
        box(id).x < -1 ||
        box(id).y < -1 ||
        box(id).right > innerWidth + 1 ||
        box(id).bottom > innerHeight + 1,
    )
    if (box('tour-level').left < box('tour-size').right) issues.push('overlap in title')
    if (box('tour-help').bottom >= box('tour-count').top) issues.push('overlap in caption')
    const buttons = document.querySelectorAll('#tour-stops button')
    if (box('tour-prev').top !== box('tour-next').top) issues.push('wrapped control')
    for (const b of buttons) {
      const { x, right, top, width } = b.getBoundingClientRect()
      if (x < 0 || right > innerWidth || width < 24 || top !== box('tour-prev').top)
        issues.push([b.title, width, top, box('tour-prev').top])
    }
    return issues
  })
  assert.deepEqual(clipped, [], m.id + ' view ' + i + ' at width ' + p.viewportSize().width)
  count++
}

try {
  const p = await tab(1366, 768)
  p.setDefaultTimeout(6500)
  p.on('websocket', () => sockets++)
  await p.goto(url)
  await p.waitForSelector('#open-tour:visible')
  await p.evaluate(async () => {
    const { Scene } = await import('./three.js')
    const prev = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (r, s, c, ...args) {
      if (this.fog && r.domElement.id === 'world') {
        window.observed = { ...c.position, yaw: c.rotation.y, pitch: c.rotation.x, fov: c.fov }
      }
      prev.call(this, r, s, c, ...args)
    }
  })
  for (const m of Object.values(maps)) {
    await p.click('#maps button[data-map="' + m.id + '"]')
    await p.click('#open-tour')
    await p.waitForSelector(tour)
    const n = viewsFor(m.id).length
    assert.equal(await p.locator('#tour-stops button').count(), n + 1)
    assert.equal(arenaNotes[m.id].length, n + 1)
    await readout(p, m, 0)
    assert.equal(await p.isHidden('#tour-aerial'), !!m.interior)
    await p.keyboard.press('o')
    if (!m.interior) {
      await above(p, m)
      await p.click('#tour-pins button:first-child')
      await readout(p, m, 1)
      await p.keyboard.press('Home')
    } else assert.equal(await p.isVisible('#tour-pins'), false)
    await readout(p, m, 0)
    for (let i = 1; i <= n; i++) {
      await p.keyboard.press('ArrowRight')
      await readout(p, m, i)
    }
    await p.keyboard.press('ArrowRight')
    await readout(p, m, 0)
    await p.keyboard.press('Escape')
    await p.waitForSelector('#open-tour:focus')
    assert.equal(await p.getAttribute('#maps [aria-pressed=true]', 'data-map'), m.id)
  }
  await p.click('#maps [data-map=oilrig]')
  await p.selectOption('#arena-filter', '1')
  const old = p.url()
  await p.click('#open-tour')
  await p.keyboard.press('5')
  await readout(p, maps.oilrig, 5)
  await p.click('#tour-aerial')
  const top = await above(p, maps.oilrig)
  const cab = '#tour-pins button:nth-child(5)'
  await p.hover(cab)
  assert.match(await p.textContent('#tour-count'), /05 . Crane cab/i)
  assert.equal(await p.textContent('#tour-stops [data-preview]'), '5')
  await p.mouse.wheel(0, -130)
  await p.waitForFunction((f) => window.observed.fov < f - 2, top.fov)
  await p.keyboard.press('-')
  await p.waitForFunction((f) => window.observed.fov > f - 0.6, top.fov)
  await p.keyboard.press('=')
  await p.waitForFunction((f) => window.observed.fov < f - 2, top.fov)
  await p.keyboard.press('r')
  await above(p, maps.oilrig)
  await p.keyboard.press('o')
  await readout(p, maps.oilrig, 5)
  const heading = () => p.evaluate(() => window.observed.yaw)
  const base = await heading()
  await p.mouse.move(422, 400)
  await p.mouse.down()
  await p.mouse.move(676, 270, { steps: 5 })
  await p.mouse.up()
  await p.waitForFunction((x) => Math.abs(window.observed.yaw - x) > 0.2, base)
  assert(await p.locator('#tour-reset').isVisible())
  await p.click('#tour-reset')
  await readout(p, maps.oilrig, 5)
  await p.keyboard.down('a')
  await p.waitForFunction((x) => window.observed.yaw > x + 0.06, base)
  await p.keyboard.up('a')
  await p.keyboard.press('r')
  await readout(p, maps.oilrig, 5)
  for (const key of ['K', 'M', 'C', 'N', 'G', 'B', 'P']) await p.keyboard.press(key)
  assert.equal(await p.locator('dialog[open]').count(), 1)
  assert(await p.isVisible(tour))
  await p.click('#tour-exit')
  await p.waitForSelector('#open-tour:focus')
  assert.equal(p.url(), old)
  assert.equal(await p.inputValue('#arena-filter'), '1')
  assert.equal(await p.getAttribute('#team-size [aria-pressed=true]', 'data-size'), '1')
  const phone = await tab(390, 844, { hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  phone.on('websocket', () => sockets++)
  await phone.goto(url + '?map=oilrig&tour=5')
  await phone.waitForSelector(tour)
  assert.equal(await phone.textContent('#tour-name'), 'Crane cab')
  assert.equal(new URL(phone.url()).search, '?map=oilrig')
  await phone.tap('#tour-prev')
  assert.equal(await phone.textContent('#tour-name'), 'Helipad')
  await phone.tap('#tour-next')
  assert.equal(await phone.textContent('#tour-name'), 'Crane cab')
  const cdp = await phone.context().newCDPSession(phone)
  for (const [type, x] of [
    ['touchStart', 111],
    ['touchMove', 222],
    ['touchEnd', 0],
  ])
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x ? [{ x, y: 373, id: 1 }] : [],
    })
  await phone.waitForSelector('#tour-reset:visible')
  await phone.tap('#tour-aerial')
  const pin = phone.locator(cab)
  await pin.waitFor({ state: 'visible' })
  const rect = await pin.boundingBox()
  assert(rect.x > 84 && rect.y > 0, 'both contacts must start inside the viewport')
  assert(
    await pin.evaluate((b) => {
      const r = b.getBoundingClientRect()
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b
    }),
    'first contact must land on the crane pin',
  )
  const x = Math.round(rect.x + rect.width / 2),
    y = Math.round(rect.y + rect.height / 2)
  const fingers = (type, coords) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: coords.map(([x, y], id) => ({ id: id + 1, x, y })),
    })
  const pinchStart = await phone.locator('#tour-pins button:first-child').boundingBox()
  await fingers('touchStart', [
    [x, y],
    [x - 84, y],
  ])
  await fingers('touchMove', [
    [x + 35, y],
    [x - 129, y],
  ])
  await fingers('touchEnd', [])
  await phone.waitForSelector('#tour-zoom:visible')
  await phone.waitForSelector('#tour-reset:visible')
  await phone.waitForFunction((y) => {
    const a = document.querySelector('#tour-pins button:first-child')
    return a.hidden || a.getBoundingClientRect().y > y + 32
  }, pinchStart.y)
  await phone.tap('#tour-reset')
  await pin.waitFor({ state: 'visible' })
  await pin.tap()
  assert.equal(await phone.textContent('#tour-name'), 'Crane cab')
  await phone.tap('#tour-exit')
  await phone.waitForSelector('#menu:visible')
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [545, 320],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1060, 640],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    await p.click('#open-tour')
    await p.click('#tour-aerial')
    await above(p, maps.oilrig)
    for (const i of [0, 1, 2, 4, 5, 7, 8, 9]) {
      await p.locator('#tour-stops button').nth(i).click()
      await readout(p, maps.oilrig, i)
    }
    await p.click('#tour-exit')
  }
  assert.equal(sockets, 0, 'tour must stay outside the room protocol')
  await p.click('#action')
  await p.waitForSelector('#link:visible')
  assert(await p.isHidden('#open-tour'))
  assert.equal(sockets, 1)
  console.log(
    count +
      ' rendered tour poses and ' +
      pinsChecked +
      ' physical pins passed. Keyboard, touch, resize, selection and room entry passed.',
  )
} finally {
  await done()
}
