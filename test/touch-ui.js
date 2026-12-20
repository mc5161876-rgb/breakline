import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { walkBit } from '../public/gait.js'
import { crouchBit } from '../public/stance.js'

const { url, tab, done } = await setup()
try {
  const desktop = await tab(568, 320)
  const page = await tab(390, 780, { isMobile: true, hasTouch: true })
  const cdp = await page.context().newCDPSession(page)
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    const lock = Element.prototype.requestPointerLock
    window.lockRequests = 0
    Element.prototype.requestPointerLock = function (...args) {
      window.lockRequests++
      return lock.apply(this, args)
    }
  })
  const moves = []
  let state
  page.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') state = m
    })
    ws.on('framesent', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'move') moves.push(m)
    })
  })
  const player = () => state?.players[0]
  const wait = async (test, timeout = 5000) => {
    const end = Date.now() + timeout
    while (!test()) {
      if (Date.now() > end) throw Error('Timed out waiting for ' + test)
      await page.waitForTimeout(18)
    }
  }
  const touch = (type, ...touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
  async function centre(id, selector) {
    const r = await page.locator(selector).boundingBox()
    assert(r, 'missing ' + selector)
    return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  async function layout(label, width, height) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const issues = await page.evaluate(() => {
      const problems = []
      const nodes = [
        ...document.querySelectorAll(
          '#touch-controls > *,#touch-target,#score,#notice:not(:empty),#health,#ammo,#round-picker button,.pick-clock',
        ),
      ].filter((el) => el.getClientRects().length)
      const hit = (r, s) =>
        Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 &&
        Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1
      const mid = {
        left: innerWidth / 2 - 25,
        right: innerWidth / 2 + 25,
        top: innerHeight / 2 - 25,
        bottom: innerHeight / 2 + 25,
      }
      for (const [i, el] of nodes.entries()) {
        const name = el.id || el.dataset.pick || el.innerText
        const r = el.getBoundingClientRect()
        if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)
          problems.push(name + ' outside screen')
        if (el.closest('#touch-controls,#hud') && hit(r, mid))
          problems.push(name + ' blocks centre')
        if (
          el.matches('button,[data-pad]') &&
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
          problems.push(name + ' cannot be tapped')
        for (const other of nodes.slice(i + 1))
          if (hit(r, other.getBoundingClientRect()))
            problems.push(name + ' overlaps ' + (other.id || other.innerText))
      }
      return problems
    })
    if (process.env.TOUCH_PREVIEW_DIR)
      await page.screenshot({
        path: process.env.TOUCH_PREVIEW_DIR + '/' + label + '-' + width + '.png',
      })
    assert.deepEqual(issues, [], label + ' at ' + width + 'x' + height + ': ' + issues.join(', '))
  }
  const checkLock = async () =>
    assert(await page.evaluate(() => !document.pointerLockElement && window.lockRequests === 0))
  const clear = async () => {
    const n = moves.length
    await wait(() => moves.length >= n + 6)
    for (const m of moves.slice(-4))
      assert(!m.k && !m.fire, 'held movement or action after release')
    assert.equal(await page.locator('[data-pad][data-down]').count(), 0)
  }

  await page.goto(url + '/?map=spillway&grenades')
  await page.waitForSelector('#menu[data-home]')
  assert(
    await page.evaluate(
      () => matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0,
    ),
  )
  assert.equal(await page.locator('#review, #hear-steps').count(), 0)
  assert(await page.isVisible('#customize'))
  assert(await page.isVisible('#open-tour'))
  await page.tap('#customize')
  await page.tap('#locker [data-tab=Blades]')
  assert.equal(await page.locator('[data-blade-key]:visible').count(), 0)
  assert.equal(await page.locator('#locker-Blades .locker-cycle svg:visible').count(), 2)
  assert.deepEqual(await page.locator('[data-equipped]').allTextContents(), ['Knife', 'Karambit'])
  await page.tap('#locker-back')
  await page.tap('#open-loadout')
  assert(await page.isHidden('.pick-play'))
  await layout('picker', 390, 780)
  await layout('picker', 480, 320)
  await layout('picker', 568, 320)
  await page.tap('#pick-confirm')
  await page.tap('#practice')
  await page.waitForSelector('#touch-controls:visible')
  await wait(() => state?.practice?.mode === 'still')
  await checkLock()
  const beforeEmote = player().z
  await page.tap('#touch-emote')
  await page.tap('#emote-wheel [data-slot="0"]')
  await wait(() => player().emote === 'griddy' && player().z < beforeEmote - 0.12)
  await page.waitForSelector('#touch-emote[aria-pressed=true]')
  assert.equal(await page.textContent('#touch-emote'), 'Stop')
  assert(await page.isHidden('#touch-target'))
  assert(await page.isHidden('#touch-tip'))
  await page.tap('#touch-emote')
  await wait(() => !player().emote)
  await page.waitForSelector('#touch-emote[aria-pressed=false]')
  assert.equal(await page.textContent('#touch-emote'), 'Emotes')
  assert(await page.isVisible('#touch-target'))
  assert.equal(moves.filter((m) => m.emote === 'griddy').length, 1)
  await page.tap('#touch-crouch')
  await wait(() => player().crouch === 1 && moves.at(-1).k === crouchBit)
  await page.waitForSelector('#touch-stick[data-low]')
  assert.equal(await page.getAttribute('#touch-crouch', 'aria-pressed'), 'true')
  assert.equal(await page.innerText('#touch-crouch'), 'STAND')
  assert(await page.isDisabled('#touch-emote'))
  assert.equal(await page.textContent('#touch-emote'), 'Stand to dance')
  await layout('crouched', 390, 844)
  await page.tap('#touch-menu')
  await page.waitForSelector('#menu:visible')
  await page.tap('#action')
  await page.waitForSelector('#touch-crouch[aria-pressed=true]')
  await layout('crouched', 568, 320)
  assert.equal(player().crouch, 1)
  await page.tap('#touch-crouch')
  await wait(() => !player().crouch && !moves.at(-1).k)
  await page.waitForSelector('#touch-stick:not([data-low])')
  assert.equal(await page.innerText('#touch-crouch'), 'CROUCH')
  assert(await page.isEnabled('#touch-emote'))
  for (const [w, h] of [
    [320, 568],
    [390, 780],
    [820, 1180],
    [1024, 768],
    [667, 375],
    [440, 320],
    [390, 300],
    [320, 300],
    [568, 320],
  ])
    await layout('practice', w, h)
  // Armor extends the health row into the space used by the first-look prompt.
  assert(
    await page.evaluate(() => {
      const armor = document.getElementById('armor')
      const hidden = armor.hidden
      armor.hidden = false
      const clear = !document.getElementById('touch-tip').getClientRects().length
      armor.hidden = hidden
      return clear
    }),
  )
  await page.tap('#touch-target')
  await wait(() => state.practice.mode === 'moving')
  await page.tap('#touch-target')
  await wait(() => state.practice.mode === 'still')
  await page.touchscreen.tap(388, 147)
  await clear()
  assert.equal(player().shot, 0, 'the view surface must not trigger a primary action')

  const stick = await centre(1, '#touch-stick')
  const radius = (await page.locator('#touch-stick').boundingBox()).width / 2
  const steer = (x, y) => ({ ...stick, x: stick.x + radius * x, y: stick.y + radius * y })
  const view = { id: 2, x: 346, y: 125 }
  const jump = await centre(3, '#touch-jump')
  const fire = await centre(4, '#touch-fire')
  const stance = await centre(5, '#touch-crouch')
  const startZ = player().z
  await touch('Start', stick)
  await touch('Move', steer(0, -0.4))
  await wait(() => moves.at(-1)?.k === (1 | walkBit) && player().walk && player().z < startZ)
  assert.equal(await page.getAttribute('#touch-stick', 'data-gait'), 'Walk')
  await touch('Start', stance)
  await touch('End', stance)
  await wait(() => moves.at(-1)?.k === (1 | walkBit | crouchBit) && player().crouch === 1)
  await touch('Start', stance)
  await touch('End', stance)
  await wait(() => moves.at(-1)?.k === (1 | walkBit) && !player().crouch)
  await touch('Start', view)
  await touch('Move', steer(0.7, -0.7), { ...view, x: view.x + 35, y: view.y + 22 })
  await wait(
    () => moves.at(-1)?.k === 9 && !player().walk && player().yaw < -0.1 && player().pitch < -0.05,
  )
  assert.equal(await page.getAttribute('#touch-stick', 'data-gait'), 'Run')
  assert.equal(player().shot, 0)
  await touch('Start', jump)
  await wait(() => !player().on)
  await touch('End', jump)
  await touch('Start', fire)
  await wait(() => moves.at(-1)?.k === 9 && moves.at(-1).fire && player().shot > 0)
  if (process.env.TOUCH_PREVIEW_DIR)
    await page.screenshot({ path: process.env.TOUCH_PREVIEW_DIR + '/running.png' })
  assert.equal(
    moves.filter((m) => m.k & 16).length,
    1,
    'jump must be an edge, not a continuous hold',
  )
  await touch('End', view)
  const yaw = player().yaw
  await touch('Move', { ...fire, x: fire.x - 45 })
  await wait(() => player().yaw > yaw + 0.1)
  await touch('Cancel')
  await clear()

  // All eight directions, plus a keyboard key and the same touch direction held together.
  await touch('Start', stick)
  for (const [x, y, mask] of [
    [0, -1, 1],
    [1, -1, 9],
    [1, 0, 8],
    [1, 1, 10],
    [0, 1, 2],
    [-1, 1, 6],
    [-1, 0, 4],
    [-1, -1, 5],
  ]) {
    await touch('Move', steer(x, y))
    await wait(() => moves.at(-1)?.k === mask)
  }
  await page.keyboard.down('w')
  await touch('Move', steer(0, -1))
  await page.keyboard.up('w')
  await wait(() => moves.at(-1)?.k === 1)
  await page.waitForTimeout(70)
  assert.equal(moves.at(-1).k, 1)
  await touch('End')
  await clear()
  await page.tap('#touch-extra')
  await wait(() => player().reload > 0)

  await touch('Start', steer(0, -0.85))
  await touch('Start', fire)
  await wait(() => moves.at(-1)?.k === 1 && moves.at(-1).fire)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await clear()
  await touch('End')
  await touch('Start', steer(0.85, 0))
  await wait(() => moves.at(-1)?.k === 8)
  const menu = await centre(5, '#touch-menu')
  await touch('Start', menu)
  await touch('End', menu)
  await page.waitForSelector('#menu[data-practice]:visible')
  await touch('End')
  await page.tap('#action')
  await page.waitForSelector('#touch-controls:visible')
  await clear()
  await checkLock()
  console.log(
    'Touch movement, simultaneous look, jump and action, cancellation, blur and resume passed',
  )

  await page.tap('#touch-menu')
  await page.waitForSelector('#menu[data-practice]:visible')
  assert(await page.isHidden('#round-picker'), 'the Menu release must not also tap Loadout')
  await page.tap('#open-loadout')
  await page.tap('[data-pick=Ridge]')
  await page.tap('#pick-confirm')
  await page.tap('#action')
  await page.waitForSelector('#touch-zoom:visible')
  await layout('secondary', 568, 320)
  await layout('secondary', 390, 300)
  await layout('secondary', 320, 300)
  await layout('secondary', 320, 568)
  await page.waitForSelector('#touch-zoom:enabled')
  await page.tap('#touch-zoom')
  await page.waitForSelector('#touch-zoom[aria-pressed=true]')
  await page.locator('#touch-zoom').evaluate((el) => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  })
  await page.waitForTimeout(100)
  assert.equal(await page.getAttribute('#touch-zoom', 'aria-pressed'), 'true', 'duplicate click')
  for (const item of ['Cove', 'Knife', 'Karambit', 'Ridge']) {
    await page.tap('#touch-swap')
    await page.waitForSelector('#world[data-look="' + item + '"]')
    if (item === 'Karambit') {
      assert.equal(await page.textContent('#touch-extra'), 'Inspect')
      await page.tap('#touch-extra')
    }
  }
  await page.tap('#touch-menu')
  await page.tap('#leave')
  await page.waitForSelector('#menu[data-home]')
  await page.setViewportSize({ width: 568, height: 320 })
  await page.tap('[data-map=mercato]')
  await page.tap('#challenge')
  await page.waitForSelector('#round-picker:visible')
  await layout('challenge-picker', 568, 320)
  await page.tap('#pick-confirm')
  await wait(() => state.phase === 'live', 9000)
  await layout('challenge', 568, 320)
  await page.tap('#touch-menu')
  await page.waitForSelector('#menu[data-bot]:visible')
  await page.tap('#action')
  await page.waitForSelector('#touch-controls:visible')
  await checkLock()
  await page.waitForSelector('#record:visible', { timeout: 55000 })
  assert(!(await page.isVisible('#touch-controls')))
  await page.tap('#action')
  await page.waitForSelector('#round-picker:visible')
  await layout('challenge-retry', 390, 780)
  await page.waitForSelector('#touch-controls:visible')
  await checkLock()
  await page.tap('#touch-menu')
  await page.tap('#leave')
  await page.waitForSelector('#menu[data-home]')
  assert(!(await page.isVisible('#touch-controls')))
  // WebKit's mobile emulation delivers touch pointers with zero reported
  // touch points. Keep a real tap path available on that capability profile.
  await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { value: 0 }))
  await page.reload()
  await page.waitForSelector('html[data-touch] #menu[data-home]')
  assert(await page.evaluate(() => 'ontouchstart' in window && navigator.maxTouchPoints === 0))
  await page.tap('#practice')
  await page.waitForSelector('#touch-menu:visible')
  await page.tap('#touch-menu')
  await page.waitForSelector('#menu[data-practice]:visible')
  await checkLock()
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Touch loadout, gear, challenge, retry and main menu passed')

  // Touch support alone must not take controls from a fine primary pointer.
  await desktop.addInitScript(() =>
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 }),
  )
  await desktop.goto(url + '/?free')
  await desktop.waitForSelector('#menu[data-home]')
  assert(!(await desktop.evaluate(() => document.documentElement.hasAttribute('data-touch'))))
  await desktop.click('#open-loadout')
  await desktop.click('[data-pick=Ember]')
  await desktop.keyboard.press('Digit2')
  await desktop.keyboard.press('Enter')
  await desktop.waitForSelector('#menu:visible')
  assert.equal(await desktop.getAttribute('#world', 'data-primary'), 'Delta')
  await desktop.click('#practice')
  await desktop.waitForSelector('#hud:visible')
  assert(!(await desktop.isVisible('#touch-controls')))
  assert(await desktop.isVisible('#look'))
  assert(await desktop.isChecked('#free-cursor'))
  await desktop.keyboard.press('Escape')
  await desktop.waitForSelector('#menu:visible')
  console.log(
    'Narrow desktop stays mouse/keyboard only. Mixed mouse and keyboard selection confirmed.',
  )
} finally {
  await done()
}
