import { matchFixture, until } from './match-fixture.js'
import assert from 'node:assert/strict'
import { maps } from '../public/maps.js'

const atColumn = (game, n) => {
  const board = maps.vault.boards[3 * n]
  Object.assign(game.players[0], { x: board.x + 1, z: board.z, yaw: Math.PI / 2, pitch: 0 })
}
const match = await matchFixture({ place: (game) => atColumn(game, 0) })
try {
  const pages = await match.start()
  const [host, guest] = pages
  const game = await match.round(1)
  const player = () => host.s.players[0]
  const { ammo, handgunAmmo, shot } = player()
  const cleared = async (n) => {
    await until(() => pages.every((p) => p.s.players[0].breaches === n))
    for (const p of pages) {
      assert.equal(p.s.boards.length, 12)
      assert.deepEqual(
        p.s.boards,
        p.s.boards.map((hp, i) => (i < 3 * n ? 0 : 3)),
        JSON.stringify({
          n,
          hp: p.s.boards,
          x: player().x,
          z: player().z,
          yaw: player().yaw,
          pitch: player().pitch,
        }),
      )
    }
  }
  const look = () => host.getAttribute('#world', 'data-look')
  const primary = await look()
  for (let i = 0; i < 2; i++) {
    const pistol = i === 1
    if (pistol) {
      atColumn(game, 1)
      await host.keyboard.press('2')
      await until(() => player().sidearm)
    }
    await host.keyboard.press('v')
    await until(() => pages.every((p) => p.s.players[0].knife && p.s.players[0].swing > 0))
    assert.equal(await look(), 'Knife')
    await cleared(i + 1)
    await until(() =>
      pages.every((p) => !p.s.players[0].knife && p.s.players[0].sidearm === pistol),
    )
    assert.equal(await look(), pistol ? 'Cove' : primary)
  }
  atColumn(game, 2)
  await host.keyboard.press('3')
  await until(() => player().knife)
  // Free-cursor movement would turn the character away from the closer column.
  await host.mouse.down()
  await cleared(3)
  atColumn(game, 3)
  await cleared(4)
  await host.mouse.up()
  await until(() => !player().swing)
  await host.waitForTimeout(780)
  assert(!player().swing && !guest.s.players[0].swing)
  assert(player().knife)
  for (const p of pages) {
    const a = p.s.players[0]
    assert.deepEqual([a.ammo, a.handgunAmmo, a.shot], [ammo, handgunAmmo, shot])
    assert.equal(p.s.players[1].hp, 100)
  }
  console.log(
    'Quick melee returns both guns, held blade breaches twice, release stops, no shots or phantom damage on either client',
  )
} finally {
  await match.close()
}
