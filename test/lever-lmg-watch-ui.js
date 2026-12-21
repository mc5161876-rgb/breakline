import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { gearName } from '../public/gear-names.js'
import {
  cycleTicks,
  leverCapacity,
  leverFirstRoundTicks,
  leverRoundTicks,
  beltReloadTicks,
  reloadTicks,
  duelDefaults,
} from '../public/duel.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720, { reducedMotion: 'reduce' })
  page.setDefaultTimeout(10000)
  const seek = async (tick) => {
    await page.locator('#watch-seek').fill(String(tick))
    await page.waitForFunction((t) => window.seen?.tick === t, tick)
    return page.evaluate(() => window.seen)
  }
  for (const empty of [false, true]) {
    const guns = empty ? ['Belt', 'Lever'] : ['Lever', 'Belt']
    const label = encodeURIComponent(gearName(guns[0]))
    await page.goto(url + '/?map=mercato&watch&reload=' + label + (empty ? '&empty' : ''))
    await page.waitForSelector('[data-action=Reload][aria-current=true]')
    await page.evaluate(async () => {
      const T = await import('/three.js')
      const after = T.Scene.prototype.onAfterRender
      T.Scene.prototype.onAfterRender = function (...args) {
        const props = this.getObjectByName('Karambit')?.parent
        if (props && this.getObjectByName('Left')) {
          const gun = props.children.find((o) => o.visible)
          const part = (id) => gun.getObjectByName(gun.name + '_' + id)
          window.seen = {
            tick: +document.querySelector('#watch-seek').value,
            id: gun.name,
            loop: part('Loop')?.rotation.x,
            slide: part('Slide')?.position.z,
            mag: part('Mag')?.position.y,
            round: part('Mag')?.visible,
            lid: part('Cover')?.rotation.x,
            feed: part('Feed')?.visible,
          }
        }
        after.apply(this, args)
      }
    })
    for (const id of guns) {
      if (id !== guns[0]) await page.selectOption('#watch-camera', 'preview-' + id)
      assert((await page.textContent('#watch-camera option:checked')).includes(gearName(id)))
      await page.click('[data-action=Shoot]')
      await page.waitForSelector('[data-action=Shoot][aria-current=true]')
      const shot = Number(await page.inputValue('#watch-seek'))
      const start = shot + cycleTicks + 12
      const max = Number(await page.getAttribute('#watch-seek', 'max'))
      const time = max + 1 - 14 - start
      if (id === 'Lever') {
        assert((await seek(shot + 15)).loop > 1)
        assert.equal((await seek(shot + 32)).loop, 0)
        let at = start
        for (let i = 0; i < (empty ? leverCapacity : 3); i++) {
          assert.equal((await seek(at + 1)).round, false)
          assert.equal((await seek(at + 18)).round, true)
          at += i ? leverRoundTicks : leverFirstRoundTicks
        }
        assert.equal(at - start, time)
        assert.equal((await seek(max)).round, false)
      } else {
        assert.equal(time, reloadTicks(duelDefaults, id, empty))
        assert((await seek(shot + 2)).slide > 0.2)
        const opened = await seek(start + 80)
        assert(opened.lid < -1)
        assert.equal(opened.feed, !empty)
        assert((await seek(start + 145)).mag < -3)
        assert.equal((await seek(start + 242)).feed, true)
        if (empty) assert((await seek(start + beltReloadTicks + 17)).slide > 0.1)
        const end = await seek(max)
        assert(Math.abs(end.lid) < 0.001 && Math.abs(end.mag) < 0.001)
        assert.deepEqual(await seek(start + 80), opened)
      }
      await page.click('[data-action=Reload]')
      await page.click('#watch-speed')
      await page.click('#watch-repeat')
      await page.waitForFunction(
        (start) => window.seen.tick > start + 6 && window.seen.tick < start + 60,
        start,
      )
      await page.click('#watch-play')
      assert.equal(await page.textContent('#watch-speed'), '0.5×')
      await page.click('#watch-speed')
      console.log(gearName(id), empty ? 'empty' : 'partial', time, 'ticks')
    }
  }
} finally {
  await done()
}
