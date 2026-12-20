import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { matchFixture, until } from './match-fixture.js'
import { emoteList } from '../public/emotes.js'
import { cosmeticsKey } from '../public/cosmetics.js'
import { observeWardrobe } from './wardrobe-view.js'

const launcher = '/?map=summit&emotes'
const preview = await setup()
try {
  const page = await preview.tab(1400, 800)
  page.setDefaultTimeout(14000)
  await page.goto(preview.url + launcher)
  await page.waitForSelector('#dance-room[open]')
  const rows = page.locator('#dance-list button:visible')
  assert.equal(await rows.count(), emoteList.length)
  assert.equal(await page.textContent('#dance-title'), 'Griddy')
  await page.fill('#dance-search', 'pair')
  assert.equal(await rows.count(), 26)
  await page.fill('#dance-search', 'High Hand Windmill')
  await page.click('#dance-pair')
  assert.equal(await page.textContent('#dance-pair'), 'Solo view')
  assert.equal(await page.getAttribute('#dance-pair', 'aria-pressed'), 'true')
  await page.fill('#dance-search', '10:45')
  assert(!(await page.isVisible('#dance-pair')))
  assert.equal(await rows.count(), 1)
  assert.equal(await page.textContent('#dance-title'), 'Kick to Balance')
  await page.click('#dance-speed')
  assert.equal(await page.textContent('#dance-speed'), '0.5×')
  await page.click('#dance-angle')
  await page.locator('#dance-seek').fill('140')
  assert.equal(await page.textContent('#dance-pause'), 'Play')
  await page.click('#dance-equip')
  await page.reload()
  await page.waitForSelector('#dance-room[open]')
  assert.equal(await page.textContent('#dance-title'), 'Kick to Balance')
  await page.click('#dance-equip')
  await page.keyboard.press('p')
  await page.waitForSelector('#hud:visible')
  await page.keyboard.press('g')
  await page.locator('#look').filter({ hasText: 'G Stop' }).waitFor()
  assert.match(await page.textContent('#look'), /Kick to Balance/)
  await page.keyboard.press('n')
  await page.waitForSelector('#dance-room[open]')
  await page.fill('#dance-search', 'salsa')
  await page.click('#dance-equip')
  await page.waitForFunction(() => {
    const text = document.getElementById('look').textContent
    return text.includes('Salsa Salute') && text.includes('G Stop')
  })
  const phone = await preview.tab(390, 844, {
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  phone.setDefaultTimeout(12000)
  // Pause the saved character's network response. Reduced-motion users
  // need a first frame even if they never press Play or turn the model.
  await phone.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ wardrobe: { role: 'Farmer', sex: 'Male' } }))
  }, cosmeticsKey)
  const body = Promise.withResolvers()
  await phone.route('**/crew-harvest.glb', async (route) => {
    await body.promise
    await route.continue()
  })
  await phone.goto(preview.url + launcher, { waitUntil: 'domcontentloaded' })
  await phone.waitForSelector('#dance-room[open]')
  await phone.waitForSelector('#dance-stage[aria-busy=true]')
  await observeWardrobe(phone)
  body.resolve()
  await phone.waitForFunction(() => window.subject?.role === 'Farmer')
  assert(await phone.locator('#dance-stage .role-progress').isHidden())
  await phone.tap('#dance-next')
  assert.equal(await phone.textContent('#dance-pause'), 'Play')
  assert.equal(await phone.textContent('#dance-title'), 'Goal Line Griddy')
  await phone.fill('#dance-search', 'High Hand Windmill')
  await phone.tap('#dance-pair')
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [390, 300],
    [320, 568],
    [620, 522],
    [680, 550],
    [768, 1024],
  ]) {
    await phone.setViewportSize({ width, height })
    const stage = await phone.locator('#dance-stage').boundingBox()
    assert(stage.height > 80 && stage.width > 140, JSON.stringify({ width, height, stage }))
    for (const id of ['equip', 'back', 'next', 'search', 'angle', 'pair']) {
      const r = await phone.locator('#dance-' + id).boundingBox()
      assert(
        r.x >= 0 && r.x + r.width <= width + 1 && r.y >= 0 && r.y + r.height <= height + 1,
        JSON.stringify({ id, width, height, r }),
      )
    }
  }
  await phone.tap('#dance-equip')
  await phone.waitForSelector('#dance-room[open]', { state: 'detached' })
  console.log(
    'Launcher, picker, speed, drag timeline, saved selection, use now and phone layouts passed.',
  )
} finally {
  await preview.done()
}

const match = await matchFixture({ map: 'spillway' })
try {
  const pages = await match.start()
  const game = await match.round(1)
  const moves = ['High Hand Windmill', 'Counter Windmill'].map((name) =>
    emoteList.find((d) => d.name === name),
  )
  await Promise.all(
    pages.map(async (page, i) => {
      await page.keyboard.press('n')
      await page.waitForSelector('#dance-room[open]')
      await page.fill('#dance-search', moves[i].name)
      assert.equal(await page.textContent('#dance-equip'), 'Use now')
      await page.click('#dance-equip')
    }),
  )
  await until(() =>
    pages.every((p) =>
      moves.every((move, i) => p.s.players[i].emote === move.id && p.s.players[i].emoteTick > 2),
    ),
  )
  await pages[1].keyboard.press('g')
  await until(() =>
    pages.every((p) => !p.s.players[1].emote && p.s.players[0].emote === moves[0].id),
  )
  await pages[0].keyboard.press('w')
  await until(() => pages.every((p) => !p.s.players[0].emote))
  // A modal over live play must yield to the kill and the next picker
  // without silently equipping whichever row was being previewed.
  const guest = pages[1]
  await guest.keyboard.press('n')
  await guest.waitForSelector('#dance-room[open]')
  await guest.click('#dance-next')
  game.damage(1, 100)
  await until(() => pages.every((p) => p.s.phase === 'result'))
  await guest.waitForSelector('#recap:visible')
  assert.equal(await guest.locator('#dance-room[open]').count(), 0)
  assert.equal(await guest.evaluate(() => localStorage.getItem('breakline.emote.v1')), moves[1].id)
  game.ticks = 3
  await match.round(2)
  console.log('Two clients received both partner parts and cancelled them independently.')
} finally {
  await match.close()
}
