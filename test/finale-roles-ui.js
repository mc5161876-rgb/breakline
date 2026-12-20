import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { Game } from '../game.js'
import { GodDuel } from '../god-bot.js'
import { cosmeticsKey } from '../public/cosmetics.js'
import { withRole } from '../public/wardrobe.js'

const capture = process.env.FINALE_REVIEW
const { url, tab, done } = await setup({ friends: true })
const peers = []
let game
const reset = Game.prototype.reset
Game.prototype.reset = function (phase) {
  reset.call(this, phase)
  game = this
}
const names = ['WWWWWWWWWWWWWWWW', 'Festive', 'March', 'WWWWWWWWWWWWWWWW']
const costumes = [
  withRole({}, 'Samurai', 'Female'),
  null,
  null,
  { ...withRole({}, 'Tracker', 'Male'), skin: 'Umber', markings: 'River' },
]
async function player(link, seat, phone) {
  const p = phone ? await tab(390, 844, { hasTouch: true, isMobile: true }) : await tab(1104, 648)
  p.setDefaultTimeout(13000)
  p.pick = (key) => (phone ? p.tap(key) : p.click(key))
  await p.addInitScript(
    ([key, wardrobe, name]) => {
      localStorage.setItem(key, JSON.stringify({ wardrobe }))
      localStorage.setItem('breakline.matchName.v1', name)
    },
    [cosmeticsKey, costumes[seat], names[seat]],
  )
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') p.s = m
    }),
  )
  await p.goto(link)
  await p.waitForSelector('#menu:visible')
  if (!phone) await p.check('#free-cursor')
  // Inspect the actual costume on the rendered podium, not just the label
  // or the user's requested outfit. Both participants can use the same rig.
  await p.evaluate(async () => {
    const T = await import('./three.js')
    const after = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (...args) {
      if (this.background?.isCanvasTexture && args[2]?.fov === 29) {
        const subjects = this.children.filter((o) => o.visible && o.getObjectByName('Pelvis'))
        const actor = subjects[0]
        const body = actor?.getObjectByName('Harbor') ?? actor?.getObjectByName('Flint')
        const face = actor?.getObjectByName('Clown face')
        window.podium = {
          count: subjects.length,
          role: body?.userData.role,
          sex: body?.userData.sex,
          markings: body?.userData.markings,
          sameFace: !!face?.visible && face.material === body?.material,
          champion: body?.material.name === 'Flint | Champion',
          armed: !!actor?.getObjectByName('RivalLooks'),
        }
      }
      after.apply(this, args)
    }
  })
  return p
}
function score(victim, owner) {
  game.players[victim].fatal = { owner, weapon: 'Delta', zone: 'body', distance: 12 }
  assert.equal(game.damage(victim, 100), 100)
}
async function start(pages) {
  for (const p of pages) await p.pick('#action')
  if (!(game instanceof GodDuel))
    for (const ws of peers) ws.send(JSON.stringify({ type: 'ready', epoch: game.epoch }))
  await Promise.all(pages.map((p) => p.pick('#pick-confirm')))
  assert.equal(game.phase, 'countdown')
  game.ticks = 4
  await until(() => pages.every((p) => p.s.phase === 'live'))
  for (const p of pages) await p.waitForSelector('#hud:visible')
}
async function check(p, side, name, expected, label, shot) {
  await p.waitForSelector('#match-finale[data-feature=' + side + ']:visible')
  assert.equal(await p.textContent('.match-star strong'), name)
  if (p.s.teamSize > 1) {
    const index = Number(name.at(-1))
    const squad = index === 1 ? 'Alpha 1' : 'Bravo 2'
    const title = side === 'winner' ? 'Winner' : 'Runner-up'
    assert.equal(await p.textContent('.match-star span'), title + ' · ' + squad)
  }
  assert(
    await p
      .locator('.match-star strong')
      .evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth + 1 && parseFloat(getComputedStyle(el).fontSize) >= 14,
      ),
  )
  assert.equal(await p.textContent('.match-summary strong'), label)
  assert(await p.isHidden('#hud'))
  assert(await p.isHidden('#menu'))
  assert(await p.isHidden('#touch-controls'))
  assert(await p.isHidden('#dance-room'))
  await p.waitForFunction(() => window.podium)
  const actor = await p.evaluate(() => window.podium)
  assert.equal(actor.count, 1)
  assert.equal(actor.armed, false)
  assert.equal(actor.role, expected?.role)
  assert.equal(actor.sex, expected?.sex)
  assert.equal(actor.markings, expected?.markings)
  assert.equal(actor.sameFace, side === 'loser' && !!expected?.role)
  assert.equal(actor.champion, expected === 'bot')
  if (capture) {
    await p.waitForTimeout(side === 'winner' ? 475 : 660)
    await p.screenshot({ path: capture + '/' + shot + '-' + side + '.jpg', quality: 95 })
  }
}
async function menu(p) {
  await p.waitForSelector('#action:visible')
  assert(await p.isHidden('#match-finale'))
  assert.equal(await p.getAttribute('body', 'data-finale'), null)
  assert(await p.isHidden('#dance-room'))
}
try {
  const host = await player(url + '?map=vault&free', 0, true)
  await host.pick('[data-size="2"]')
  await host.selectOption('#round-goal', '1')
  await host.pick('#action')
  await host.waitForSelector('#link:visible')
  const link = await host.inputValue('#link')
  const id = new URL(link).hash.slice(1)
  for (let i = 1; i < 3; i++) {
    const ws = new WebSocket(new URL('play', url).href.replace('http:', 'ws:'))
    peers.push(ws)
    await once(ws, 'open')
    ws.send(JSON.stringify({ type: 'join', id }))
    await until(() => host.s?.online[i])
    ws.send(JSON.stringify({ type: 'playerName', name: names[i] }))
  }
  const guest = await player(link, 3, false)
  const pages = [host, guest]
  await until(() =>
    pages.every(
      (p) =>
        p.s?.phase === 'ready' &&
        p.s.names[3] === names[3] &&
        p.s.appearance[3]?.wardrobe.role === 'Tracker',
    ),
  )
  await start(pages)
  assert.equal(game.teamSize, 2)
  assert.equal(game.config.goal, 1)
  await host.tap('#touch-emote')
  await host.tap('#emote-wheel [data-slot="0"]')
  await until(() => pages.every((p) => p.s.players[0].emote))
  await guest.keyboard.press('n')
  await guest.waitForSelector('#dance-room[open]')
  score(2, 1)
  await until(() => pages.every((p) => !p.s.players[2].hp))
  score(0, 3)
  await until(() => pages.every((p) => p.s.phase === 'match'))
  for (const p of pages) assert(!p.s.players.some((x) => x.emote))
  for (const side of ['winner', 'loser'])
    await Promise.all(
      pages.map((p, i) =>
        check(
          p,
          side,
          names[0] + (side === 'winner' ? ' · 4' : ' · 1'),
          side === 'winner' ? costumes[3] : costumes[0],
          i ? 'Match won' : 'Match lost',
          'bravo-' + i,
        ),
      ),
    )
  await Promise.all(pages.map((p) => p.pick('#match-finale button')))
  await Promise.all(pages.map(menu))
  await host.setViewportSize({ width: 568, height: 320 })
  await start(pages)
  score(1, 2)
  await until(() => pages.every((p) => !p.s.players[1].hp))
  score(3, 0)
  await Promise.all(
    pages.map((p, i) =>
      check(
        p,
        'winner',
        names[0] + ' · 1',
        costumes[0],
        i ? 'Match lost' : 'Match won',
        'alpha-' + i,
      ),
    ),
  )
  await guest.keyboard.press('Escape')
  await menu(guest)
  await check(host, 'loser', names[3] + ' · 4', costumes[3], 'Match won', 'alpha-0')
  await menu(host)
  console.log(
    '2v2, winner and runner-up on both teams, duplicated names, phone, desktop, interrupted emote and open picker passed.',
  )
  await guest.close()
  await host.close()
  const solo = await player(url + '?map=vault&free&challenge', 0, true)
  await solo.pick('#challenge')
  await solo.pick('#pick-confirm')
  assert(game instanceof GodDuel)
  game.ticks = 4
  await until(() => solo.s?.phase === 'live')
  score(1, 0)
  await check(solo, 'winner', names[0], costumes[0], 'Bot defeated', 'solo')
  await solo.tap('#match-finale button')
  await menu(solo)
  await solo.setViewportSize({ width: 480, height: 320 })
  await start([solo])
  score(0, 1)
  await check(solo, 'winner', 'God Bot', 'bot', 'God Bot wins', 'champion')
  await check(solo, 'loser', names[0], costumes[0], 'God Bot wins', 'champion')
  await solo.tap('#match-finale button')
  await menu(solo)
  assert(await solo.isVisible('#record'))
  console.log(
    'Touch challenge, solo victory, rematch, God Bot champion, skip and saved result passed.',
  )
} finally {
  Game.prototype.reset = reset
  for (const ws of peers) ws.close()
  await done()
}
