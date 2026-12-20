import assert from 'node:assert/strict'
import { matchFixture, until } from './match-fixture.js'
import { griddy } from '../public/emotes.js'

// Two real sockets. Exercise controls through the browser, including the
// period when a stop or a new action is still awaiting acknowledgement.
const match = await matchFixture({
  map: 'spillway',
  place(game) {
    // A clear sight line along the spawn apron, facing one another.
    Object.assign(game.players[0], { x: 0, z: 15.8 })
    Object.assign(game.players[1], { x: 0, z: 12.2 })
  },
})
try {
  const pages = await match.start()
  const [host, guest] = pages
  await match.round(1)
  for (const page of pages)
    await page.evaluate(async () => {
      const { Scene, Vector3 } = await import('./three.js')
      const after = Scene.prototype.onAfterRender
      Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
        if (scene.background)
          window.dancer = () => {
            const body = scene.children.find(
              (o) => o.visible && o.getObjectByName('RivalLooks')?.visible === false,
            )
            if (!body || body.getObjectByName('Gloves').visible) return
            const torso = body
              .getObjectByName('Torso')
              .getWorldPosition(new Vector3())
              .project(camera)
            if (torso.toArray().every((v) => Math.abs(v) < 1)) return body.position.z
          }
        after.call(this, renderer, scene, camera, ...args)
      }
    })
  const playing = (seat) =>
    until(() =>
      pages.every(({ s }) => {
        const p = s.players[seat]
        return p.emote === griddy.id && p.emoteTick > 2
      }),
    )
  const stopped = (seat) =>
    until(() =>
      pages.every(({ s }) => {
        const p = s.players[seat]
        return !p.emote && p.emoteTick === undefined && !p.emoteRecovery
      }),
    )
  const checkAim = (page, visible) =>
    page.waitForFunction((visible) => {
      const aim = document.getElementById('aim')
      const { data } = aim
        .getContext('2d')
        .getImageData(aim.width / 2 - 12, aim.height / 2 - 12, 24, 24)
      return data.some((v, i) => i % 4 === 3 && v > 0) === visible
    }, visible)
  await host.locator('#look').filter({ hasText: 'G Griddy' }).waitFor()
  await checkAim(host, true)
  const start = host.s.players[0]
  await host.keyboard.press('g')
  await playing(0)
  await host.waitForSelector('#ammo[hidden]', { state: 'attached' })
  await checkAim(host, false)
  await checkAim(guest, true)
  assert.match(await host.textContent('#look'), /G Stop/)
  assert(!guest.s.players[1].emote)
  await until(() => pages.every((p) => p.s.players[0].z < start.z - 0.3))
  // Verify both renderers moved an unarmed, visible body, beyond merely
  // receiving the server state on each socket.
  for (const p of pages) await p.waitForFunction((z) => window.dancer?.() < z - 0.2, start.z)
  await host.keyboard.down('ArrowRight')
  await until(() => pages.every((p) => p.s.players[0].yaw < start.yaw - 0.25))
  await host.keyboard.up('ArrowRight')
  await until(() => pages.every((p) => p.s.players[0].x > start.x + 0.04))
  assert(
    pages.every((p) => p.s.players[0].emote === griddy.id),
    'steering interrupted the dance',
  )
  // Both real clients must keep receiving the same live routine beyond
  // the original one-shot duration, without a second playback command.
  await until(() => pages.every(({ s }) => s.players[0].emoteTick > griddy.ticks + 3))
  await host.keyboard.press('g')
  await stopped(0)
  for (const p of pages) await p.waitForFunction(() => window.dancer() === undefined)
  await checkAim(host, true)
  await host.waitForSelector('#ammo:visible')

  await guest.keyboard.press('g')
  await playing(1)
  await guest.keyboard.press('w')
  await stopped(1)
  await until(() => Math.abs(guest.s.players[1].vz) < 0.05)
  await guest.keyboard.press('g')
  await playing(1)
  await guest.keyboard.press('Space')
  await stopped(1)
  assert(guest.s.players[1].on, 'the cancelling tap should not jump')
  await guest.keyboard.press('g')
  await playing(1)
  await guest.keyboard.press('i')
  await stopped(1)
  await guest.keyboard.press('g')
  await playing(1)
  await guest.keyboard.press('Escape')
  await stopped(1)
  assert(await guest.isVisible('#menu'))

  await host.keyboard.press('k')
  await host.click('[data-bind=emote][data-bind-slot="0"]')
  await host.keyboard.press('h')
  const capture = host.locator('#bind-capture')
  assert.match(await capture.innerText(), /Mark for team/i)
  await capture.getByText('Swap', { exact: true }).click()
  assert.equal(await host.innerText('[data-bind=mark][data-bind-slot="0"]'), 'G')
  await host.keyboard.press('Escape')
  await host.click('#action')
  await host.locator('#look').filter({ hasText: 'H Griddy' }).waitFor()
  await host.keyboard.press('h')
  await playing(0)
  await host.keyboard.press('j')
  await stopped(0)
  for (const page of pages) assert.equal(page.s.players[0].shot, 0, 'cancel fired a shot')
  await host.keyboard.press('j')
  await until(() => pages.every((p) => p.s.players[0].shot === 1))
  await checkAim(host, true)
  console.log(
    'Griddy travels, steers and replicates on both seats. Toggle, rebind, movement, inspect, menu and firing passed.',
  )
} finally {
  await match.close()
}
