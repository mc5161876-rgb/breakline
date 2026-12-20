import { setup } from './browser.js'
import assert from 'node:assert/strict'
const { url, tab, done } = await setup({ friends: true })
try {
  const p = await tab(1920, 1080)
  await p.addInitScript(() => {
    performance.setResourceTimingBufferSize(1500)
    const frames = (window.framesAudit = [])
    const frame = () => {
      frames.push(performance.now())
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'p') window.begin = performance.now()
      },
      true,
    )
  })
  for (let map of ['spillway', 'hollow', 'oilrig', 'spillway', 'hollow', 'oilrig']) {
    await p.goto(url + '?practice&free&map=' + map)
    await p.waitForSelector('#startup', { state: 'detached' })
    await p.waitForSelector('#practice:visible')
    const menu = await p.evaluate(() => performance.now())
    await p.waitForTimeout(750)
    await p.keyboard.press('p')
    await p.waitForSelector('#hud:visible')
    const hud = await p.evaluate(() => performance.now() - window.begin)
    await p.waitForTimeout(900)
    let stats = await p.evaluate(() => {
      const resources = performance.getEntriesByType('resource')
      let gaps = framesAudit
        .slice(1)
        .map((x, i) => [framesAudit[i], x - framesAudit[i]])
        .filter(([start, gap]) => start + gap > begin)
      return {
        build: document.querySelector('#world').dataset.build,
        js: resources.filter((r) => r.name.endsWith('.js')).length,
        bytes: resources.reduce((s, r) => s + r.transferSize, 0),
        worst: Math.round(Math.max(...gaps.map((g) => g[1]))),
        slow: gaps.filter((g) => g[1] > 25).length,
      }
    })
    assert(Number.isFinite(stats.worst) && stats.worst > 0)
    console.log(JSON.stringify({ map, menu: Math.round(menu), hud: Math.round(hud), ...stats }))
  }
} finally {
  await done()
}
