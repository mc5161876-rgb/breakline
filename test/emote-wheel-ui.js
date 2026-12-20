import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { emoteList } from '../public/emotes.js'

const qa = await setup()
try {
  for (const mode of ['touch', 'locked', 'free']) {
    const mobile = mode === 'touch'
    const page = await qa.tab(mobile ? 390 : 1280, mobile ? 844 : 760, {
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(6500)
    let player
    page.on('websocket', (socket) =>
      socket.on('framereceived', ({ payload }) => {
        const state = JSON.parse(payload)
        if (state.type === 'state') player = state.players[0]
      }),
    )
    await page.goto(qa.url + '/?map=spillway' + (mode === 'free' ? '&free' : ''))
    await page.click('#practice')
    await page.waitForSelector('#hud:visible')
    const wheel = page.locator('#emote-wheel')
    const slot = (n) => wheel.locator('[data-slot="' + n + '"]')
    const key = page.keyboard
    const open = async () => {
      if (mobile) await page.tap('#touch-emote')
      else await key.down('g')
      await wheel.waitFor()
    }
    const snap = async (name) => {
      if (process.env.WHEEL_REVIEW) {
        await page.evaluate(async () => {
          const img = new Image()
          img.src = './emote-icons.png'
          await img.decode()
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          )
        })
        await page.screenshot({ path: process.env.WHEEL_REVIEW + '/' + name + '.png' })
      }
    }
    await open()
    if (mobile) {
      await snap(mode)
      await page.setViewportSize({ width: 740, height: 360 })
      await snap('landscape')
      await wheel.locator('[data-by="1"]').tap()
      await slot(4).tap()
    } else if (mode === 'locked') {
      await page.waitForFunction(() => document.pointerLockElement)
      await page.mouse.move(750, 380)
      await snap(mode)
      await key.up('g')
      await until(() => player.emote)
      assert.equal(player.shot, 0)
      console.log('Pointer lock selected', player.emote)
      await page.close()
      continue
    } else {
      await slot(1).hover()
      await snap(mode)
      await key.press('f')
      await key.up('g')
      assert(!player.emote)
      await open()
      assert.match(await slot(0).getAttribute('aria-label'), /Star Jump/)
      await page.mouse.wheel(0, 100)
      await page.waitForFunction(
        () => document.querySelector('#emote-wheel header b').textContent === 'All emotes',
      )
      await slot(4).hover()
      await key.up('g')
    }
    await until(() => player.emote === emoteList[4].id)
    await until(() => player.emoteTick > emoteList[4].ticks * 2)
    assert.equal(player.shot, 0)
    if (mobile) await page.tap('#touch-jump')
    else await page.mouse.click(500, 300)
    await until(() => player.emoteRecovery > 0)
    assert.equal(player.shot, 0)
    await until(() => !player.emoteRecovery)
    assert(!player.emote)
    assert.equal(player.shot, 0)
    await open()
    if (mobile) await wheel.locator('[data-action="cancel"]').tap()
    else {
      await key.press('Escape')
      await key.up('g')
    }
    await wheel.waitFor({ state: 'hidden' })
    assert(!player.emote)
    console.log(mode, 'wheel, loop, cancellation and recovery passed')
    await page.close()
  }
} finally {
  await qa.done()
}
