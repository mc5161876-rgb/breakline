import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { Game } from '../game.js'
import { setup } from './browser.js'

export async function until(condition, timeout = 16000) {
  const until = Date.now() + timeout
  while (!condition()) {
    assert(Date.now() < until, String(condition))
    await delay(18)
  }
}

// Use two real networked tabs on loopback. Only shorten countdowns and
// select the map, initial placements and scores needed by a particular test.
export async function matchFixture({
  map = 'vault',
  names,
  kits,
  place,
  reduced = false,
  goal = 2,
  touch = false,
} = {}) {
  const { url, tab, done } = await setup({ friends: true })
  let game
  const reset = Game.prototype.reset
  Game.prototype.reset = function (phase) {
    reset.call(this, phase)
    game = this
    if (phase === 'countdown') place?.(this)
  }
  async function join(link, i) {
    const page = await tab(1104, 648, {
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: i && reduced ? 'reduce' : 'no-preference',
    })
    page.setDefaultTimeout(15000)
    if (names)
      await page.addInitScript((name) => {
        localStorage.setItem('breakline.matchName.v1', name)
      }, names[i])
    if (kits?.[i])
      await page.addInitScript((kit) => {
        localStorage.setItem('breakline.wardrobe', JSON.stringify(kit))
      }, kits[i])
    page.on('websocket', (socket) =>
      socket.on('framereceived', ({ payload }) => {
        const s = JSON.parse(payload)
        if (s.type === 'state') page.s = s
      }),
    )
    await page.goto(link)
    await page.waitForSelector('#menu:visible')
    if (!touch) await page.check('#free-cursor')
    return page
  }
  const pages = []
  async function start() {
    const h = await join(url + '?map=' + map + '&free', 0)
    await h.selectOption('#round-goal', String(goal))
    await h.click('#action')
    await h.waitForSelector('#copy:visible')
    const v = await join(h.url(), 1)
    pages.push(h, v)
    await until(() =>
      pages.every(
        (p) =>
          p.s?.phase === 'ready' && (!names || names.every((name, i) => p.s.names[i] === name)),
      ),
    )
    await ready()
    return pages
  }
  async function ready() {
    for (const p of pages) await p.click('#action')
  }
  async function round(number) {
    for (const p of pages) await p.click('#pick-confirm')
    await until(() => game?.phase === 'countdown')
    game.ticks = 4
    await until(() => pages.every((p) => p.s.phase === 'live' && p.s.round === number))
    for (const p of pages) await p.waitForSelector('#hud:visible')
    return game
  }
  async function close() {
    Game.prototype.reset = reset
    await done()
  }
  return { start, ready, round, close }
}
