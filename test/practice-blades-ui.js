import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { observeWardrobe } from './wardrobe-view.js'
import { blades } from '../public/blade-catalog.js'

const { url, tab, done } = await setup()
try {
  const p = await tab()
  p.setDefaultTimeout(10000)
  const press = (key) => p.keyboard.press(key)
  const playing = () => p.waitForSelector('#hud:visible')
  const held = async (id) => {
    await p.waitForFunction((id) => window.hands?.item === id, id)
    assert.equal(await p.getAttribute('#world', 'data-look'), id)
  }
  await p.goto(url)
  await observeWardrobe(p)
  await p.click('#practice')
  await playing()
  await press('3')
  await held('Knife')
  for (const { id } of [...blades.slice(5), ...blades.slice(0, 5), blades.at(-1)]) {
    await press('Escape')
    await p.click('#customize')
    await p.click('#locker [data-tab=Blades]')
    await p.click('#locker [data-option="' + id + '"]')
    await p.click('#locker-equip')
    await p.click('#action')
    await playing()
    await held(id)
    await press('3')
    await held(id)
    await press('1')
    await press('3')
    await held(id)
  }
  await press('Escape')
  await p.click('#leave')
  await p.waitForURL(/\?map=/)
  await observeWardrobe(p)
  await p.click('#practice')
  await playing()
  await press('3')
  await held('Undertow')
  await press('6')
  await held('Crescent')
  console.log('Verified all 11 blades, both shortcuts and a fresh practice session')
} finally {
  await done()
}
