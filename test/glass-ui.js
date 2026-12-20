import { matchFixture, until } from './match-fixture.js'
import assert from 'node:assert/strict'
import { maps } from '../public/maps.js'

const map = 'flare'
const { panels } = maps[map]
const n = panels.findIndex((p) => p.glass && p.x < 0)
const pane = panels[n]
function place(g) {
  for (const [i, p] of g.players.entries())
    Object.assign(p, {
      x: pane.x - 0.39,
      y: 0,
      z: pane.z + (i ? -1 : 1) * 0.92,
      yaw: i ? Math.PI : 0,
      pitch: 0,
    })
}

const match = await matchFixture({ map, place, reduced: true })
try {
  const pages = await match.start()
  const [host, guest] = pages
  for (const p of pages)
    await p.evaluate(() => {
      window.hints = new Set()
      const fill = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (s, ...args) {
        if (/glass|board/i.test(s)) window.hints.add(s)
        return fill.call(this, s, ...args)
      }
    })
  await match.round(1)
  await host.waitForFunction(() => [...window.hints].some((s) => s.includes('Shatter glass')))
  const player = host.s.players[0]
  const before = host.s.boards
  await host.keyboard.press('v')
  await until(() => pages.every((p) => p.s.players[0].breaches === 1))
  await until(() => pages.every((p) => !p.s.players[0].knife))
  for (const p of pages) {
    assert.deepEqual(
      p.s.boards,
      before.map((hp, j) => (Math.floor(j / 6) === n ? 0 : hp)),
    )
    assert.equal(p.s.players[1].hp, 100)
    assert.equal(p.s.players[0].ammo, player.ammo)
  }
  assert.equal(await host.evaluate(() => window.hints.has('Glass shattered')), true)
  assert.deepEqual(await host.evaluate(() => [...window.hints].filter((s) => /board/i.test(s))), [])
  assert.equal(await guest.evaluate(() => window.hints.has('Glass shattered')), false)
  console.log(
    'Quick melee clears the pane in both views. No ammo spent, false wood cue or damage through closed glass.',
  )
} finally {
  await match.close()
}
