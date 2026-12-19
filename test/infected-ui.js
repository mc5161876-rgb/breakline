import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { Game } from '../game.js'

// Three separate browser contexts play over the loopback friends host.
// Accelerate quiet parts of the clocks and line up the throws on the server.
// Movement, votes and all attacks come from the actual game controls.
const { url, tab, done } = await setup({ friends: true })
const original = Game.prototype.tick
let game
Game.prototype.tick = function () {
  if (this.online[0]) game = this
  return original.call(this)
}

async function until(test) {
  const deadline = Date.now() + 16000
  while (!test()) {
    assert(Date.now() < deadline, 'Timed out waiting for ' + test)
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}
async function join(link) {
  const p = await tab(1100, 720)
  p.setDefaultTimeout(16000)
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') p.seat = m.i
      if (m.type === 'state') p.s = m
    }),
  )
  await p.goto(link)
  await p.waitForSelector('#menu:visible')
  return p
}
async function phase(pages, name) {
  await until(() => pages.every((p) => p.s?.phase === name))
}

try {
  const host = await join(url + '?map=flare&free')
  await host.click('#infected-mode')
  assert.equal(await host.getAttribute('#infected-mode', 'aria-pressed'), 'true')
  for (const id of ['flag-mode', 'team-size', 'round-choice', 'practice', 'open-loadout'])
    assert(await host.isHidden('#' + id), id)
  await host.selectOption('#infected-count', '3')
  await host.click('#action')
  await host.waitForSelector('#copy:visible')
  await until(() => host.s?.mode === 'infected' && host.s.players.length === 3)
  const invite = await host.inputValue('#link')
  // The launcher starts an open room. Mode changes must keep the invite
  // while the host switches to a duel and back to an odd-sized outbreak.
  await host.click('#infected-mode')
  await until(() => host.s.mode === 'elimination' && host.s.players.length === 2)
  await host.click('#infected-mode')
  await until(() => host.s.mode === 'infected' && host.s.players.length === 3)
  assert.equal(await host.inputValue('#link'), invite)
  const second = await join(invite)
  await until(() => host.s.online[1] && second.s?.phase === 'warmup')
  await second.waitForSelector('#action:disabled')
  const last = await join(invite)
  const pages = [host, second, last]
  await phase(pages, 'ready')
  assert.deepEqual(
    pages.map((p) => p.seat),
    [0, 1, 2],
  )
  for (const p of pages) {
    for (const id of ['infected-mode', 'infected-count', 'team-size', 'round-goal', 'dev'])
      assert(await p.isHidden('#' + id), id)
    await p.check('#free-cursor')
  }
  await host.click('#action')
  await second.click('#action')
  await until(() => last.s.ready[0] && last.s.ready[1])
  assert.equal(last.s.phase, 'ready')
  await last.click('#action')
  await phase(pages, 'countdown')
  for (const p of pages) {
    assert(await p.isHidden('#round-picker'))
    await p.waitForSelector('#round-progress:visible')
    assert.equal(await p.textContent('#round'), 'Outbreak')
    assert.equal(p.s.infection.zero, -1)
    assert(p.s.players.every((player) => !player.infected))
  }
  const start = game.players[2].z
  await last.keyboard.down('w')
  await until(() => host.s.players[2].z < start - 0.3)
  await last.keyboard.up('w')
  game.ticks = 3
  await phase(pages, 'live')
  const zero = game.infection.zero
  assert([0, 1, 2].includes(zero))
  assert.equal(game.players.filter((p) => p.infected).length, 1)
  assert.equal(game.config.seconds, 150)
  const hunter = pages[zero]
  const other = pages[(zero + 1) % 3]
  const final = pages[(zero + 2) % 3]
  for (const p of pages) {
    const role = p === hunter ? 'infected' : 'survivor'
    await p.waitForSelector('#hud[data-infection=' + role + ']:visible')
    assert.equal(p.s.infection.zero, zero)
    assert.equal(await p.textContent('#mine'), '2')
    assert.equal(await p.textContent('#theirs'), '1')
    assert.equal(
      await p.getAttribute('#world', 'data-look'),
      p === hunter ? 'Knife' : p.s.appearance[0].style,
    )
  }
  console.log(
    'Three browsers, odd seat count, guest locks, all votes, moving countdown and roles passed',
  )

  // Choose a clear four-metre line in the starting lane facing patient zero's view.
  const sign = zero === 1 ? -1 : 1
  const place = (p, x, z) =>
    Object.assign(game.players[p.seat], { x, z: sign * z, y: 0, on: true, vx: 0, vy: 0, vz: 0 })
  place(hunter, 0, 19)
  place(other, 0, 15)
  place(final, 4, 17)
  await hunter.keyboard.press('5')
  await until(() => final.s.players[zero].insert)
  const before = game.ticks
  await hunter.keyboard.press('4')
  await until(() => pages.every((p) => p.s.players[other.seat].infected))
  assert.equal(game.players[other.seat].fatal.weapon, 'Throwing knife')
  assert(!game.players[zero].throwKnife)
  assert(game.ticks > before + 25 * 60 && game.ticks <= before + 30 * 60)
  await other.waitForSelector('#infection-status:visible')
  assert.match(await other.textContent('#infection-status'), /Respawn in/)
  await final.waitForFunction(() =>
    document.querySelector('#round-progress').textContent.includes('Last survivor'),
  )
  assert.equal(final.s.players[final.seat].points, 100)
  assert.equal(final.s.players[zero].points, 100)
  await until(() => pages.every((p) => p.s.players[other.seat].life === 1))
  assert.equal(await other.getAttribute('#world', 'data-look'), 'Knife')
  assert.equal(other.s.players[other.seat].hp, 100)
  await other.keyboard.press('2')
  assert.equal(await other.getAttribute('#world', 'data-look'), 'Knife')
  game.sweepTicks = 599
  await until(() => hunter.s.infection.radar)
  await hunter.waitForFunction(() =>
    document.querySelector('#infection-status').textContent.includes('Last ping'),
  )
  await final.waitForFunction(() =>
    document.querySelector('#infection-status').textContent.includes('Radar ping'),
  )
  console.log(
    'Throw, beacon placement, conversion, time bonus, respawn and last survivor radar passed',
  )

  place(final, 0, 17.5)
  await hunter.keyboard.press('j')
  await phase(pages, 'match')
  assert.equal(game.winner, 1)
  assert.equal(game.players[final.seat].fatal.weapon, 'Knife')
  for (const p of pages) {
    await p.waitForSelector('#infection-board:visible')
    assert.equal(await p.textContent('#title'), 'Infected win')
    assert.equal(await p.locator('#infection-board li').count(), 3)
    assert.match(await p.textContent('#infection-board [data-you]'), new RegExp('P' + (p.seat + 1)))
    assert.equal(await p.textContent('#infection-board li:first-child strong'), '200 pts')
    assert(await p.isHidden('#round-log'))
    await p.click('#action')
  }
  await phase(pages, 'countdown')
  for (const p of pages) {
    assert(p.s.players.every((player) => !player.infected && !player.insert && !player.points))
    assert.equal(p.s.infection.zero, -1)
    assert(await p.isHidden('#infection-board'))
  }
  game.ticks = 3
  await phase(pages, 'live')
  game.ticks = 3
  await phase(pages, 'match')
  for (const p of pages) {
    await p.waitForSelector('#infection-board:visible')
    assert.equal(await p.textContent('#title'), 'Survivors win')
    assert.equal(p.s.winner, 0)
  }
  console.log('Final melee conversion, points, rematch reset and survivor timeout passed')
} finally {
  Game.prototype.tick = original
  await done()
}
