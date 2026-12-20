// A Ready seat can use the default rifle without sending a loadout.
// Its null appearance must not silence either of the final two cameras.
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { setup } from './browser.js'

const game = new Game('vault', 4)
for (let i = 0; i < 8; i++) game.connect(i)
for (const i of [6, 7]) game.input(i, { type: 'appearance', style: 'Ember' })
function frame(tick) {
  const { players, appearance } = structuredClone(game.state())
  return { tick, players, appearance, strokes: [], surfaces: [], shots: [] }
}
const first = frame(0)
const hit = frame(14)
assert.equal(first.appearance[3], null)
hit.players[3].shot++
hit.shots[3] = 8
hit.players[6].shot++
hit.shots[6] = 14
hit.players[7].hp = 0
const { url, tab, done } = await setup()
try {
  const page = await tab(400, 620)
  await page.route(url + '/mix', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><input id="volume" value="70">',
    }),
  )
  await page.goto(url + '/mix')
  await page.mouse.click(1, 1)
  const tracks = await page.evaluate(
    async (frames) => {
      const { replaySound } = await import('/replay-sound.js')
      const sound = replaySound(frames, 0, 'vault', [7, 6])
      try {
        await sound.open()
        return [6, 7].map((seat) => {
          sound.listen(seat)
          return sound.canRecord()
        })
      } finally {
        sound.close()
      }
    },
    [first, hit],
  )
  assert.deepEqual(tracks, [true, true])
  console.log('Both final cameras have audio with a default spectator kit')
} finally {
  await done()
}
