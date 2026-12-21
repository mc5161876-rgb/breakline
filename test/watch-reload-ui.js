import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { gearName, primaryChoices } from '../public/gear-names.js'
import {
  duelDefaults,
  reloadTicks,
  shotTicks,
  spasShellTicks,
  leverRoundTicks,
  tempestCapacity,
} from '../public/duel.js'
const { url, tab, done } = await setup()
try {
  let connections = 0
  const page = await tab(1280, 720, { reducedMotion: 'reduce' })
  page.on('websocket', () => connections++)
  page.setDefaultTimeout(12000)
  await page.goto(url + '/?map=mercato&watch&reload=Tempest')
  const reload = '[data-action=Reload][aria-current=true]'
  await page.waitForSelector(reload)
  assert.equal(await page.inputValue('#watch-camera'), 'preview-Tempest')
  assert.equal(await page.getAttribute('#watch-play', 'aria-label'), 'Play')
  const primary = await page.inputValue('#watch-primary')
  await page.evaluate(async () => {
    const T = await import('/three.js')
    const saved = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (...args) {
      const props = this.getObjectByName('Karambit')?.parent
      if (props && this.getObjectByName('Left')) {
        const active = props.children.filter((o) => o.visible)
        const gun = active[0]
        window.testFrame = {
          active: active.map((o) => o.name),
          matrix: gun?.matrixWorld.toArray(),
          shell: gun?.getObjectByName('Spas_Shell')?.visible,
          cells: gun?.getObjectByName('Tempest_Charge')?.material.uniforms.cells.value,
        }
      }
      saved.apply(this, args)
    }
  })
  const seek = async (t) => {
    await page.locator('#watch-seek').fill(String(t))
    return page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.testFrame))),
        ),
    )
  }
  const loading = async (id) => {
    await page.waitForSelector(reload)
    const max = Number(await page.getAttribute('#watch-seek', 'max'))
    const total = reloadTicks(duelDefaults, id)
    const extra = id === 'Spas' ? 2 * spasShellTicks : id === 'Lever' ? 2 * leverRoundTicks : 0
    const start = max + 1 - 14 - total - extra
    const frame = await seek(start + Math.round(total * 0.4))
    assert.deepEqual(frame.active, [id])
    if (id === 'Spas') {
      assert(frame.shell)
      const middle = await seek(start + spasShellTicks + 2)
      assert(!middle.shell)
      assert.notDeepEqual(middle.matrix, (await seek(start + 2)).matrix)
      assert.deepEqual(middle, await seek(start + spasShellTicks + 2))
      assert((await seek(start + spasShellTicks * 2 + 12)).shell)
    }
    if (id === 'Tempest') {
      await page.click('[data-action=Shoot]')
      await page.waitForSelector('[data-action=Shoot][aria-current=true]')
      const first = Number(await page.inputValue('#watch-seek'))
      let at = first
      for (let n = 0; n < 6; n++) {
        assert.equal((await seek(at + 1)).cells, tempestCapacity - n - 1)
        at += shotTicks(duelDefaults, id, n)
      }
      assert.equal((await seek(max)).cells, tempestCapacity)
      await page.click('[data-action=Reload]')
    }
    await page.waitForSelector(reload)
  }
  await loading('Tempest')
  for (const id of [...primaryChoices, 'Cove', 'Deagle', 'Tempest']) {
    const choice = id === primary ? 'gun' : id === 'Cove' ? 'sidearm' : 'preview-' + id
    await page.selectOption('#watch-camera', choice)
    assert((await page.textContent('#watch-camera option:checked')).includes(gearName(id)))
    await loading(id)
    assert.equal(await page.inputValue('#watch-primary'), primary)
    assert(await page.isHidden('#watch-use'))
  }
  await page.click('#watch-close')
  await page.waitForSelector('#play-hub:visible')
  for (const [label, key] of [
    ['MPX', 'Swift'],
    ['Glock', 'Cove'],
    ['SPAS-12', 'Spas'],
    ['Ballista', 'Ridge'],
    ['Gold Deagle', 'Deagle'],
  ]) {
    await page.goto(url + '/?map=mercato&watch&reload=' + encodeURIComponent(label))
    await page.waitForSelector(reload)
    assert((await page.textContent('#watch-camera option:checked')).includes(gearName(key)))
    assert.equal(await page.inputValue('#watch-primary'), primary)
    if (key === 'Spas') {
      await page.click('#watch-play')
      await page.waitForTimeout(2060)
      assert(await page.isVisible(reload))
      await page.click('#watch-play')
      await page.selectOption('#watch-camera', 'Undertow')
      await page.waitForSelector('[data-action=Inspect][aria-current=true]')
    }
  }
  assert.equal(connections, 0)
  console.log('All reloads, paired cadence, three shells, paused links and kit isolation passed')
} finally {
  await done()
}
