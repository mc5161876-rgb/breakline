// Inspect the real deformed skin after rendering. The winner's name moves
// from beside the player to directly below their boots on compact screens.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  await page.route('**/podium', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<link rel="icon" href="data:,">
      <link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/finale.css">
      <script type="importmap">{"imports":{"three":"/three.js"}}</script>
      <canvas id="world"></canvas>`,
    }),
  )
  await page.goto(url + '/podium')
  await page.evaluate(async (roles) => {
    const T = await import('/three.js')
    const { loadKit, reflections } = await import('/loadout.js')
    const { outfits, characterPoses, withRole } = await import('/wardrobe.js')
    const { prepareRole } = await import('/role-models.js')
    const { finaleStage } = await import('/finale-stage.js')
    const { finaleUI } = await import('/finale-ui.js')
    const { reveal } = await import('/finale.js')
    const [assets] = await Promise.all([
      loadKit(),
      document.fonts.load('italic 800 30px Barlow'),
      document.fonts.load('700 26px Barlow'),
    ])
    const renderer = new T.WebGLRenderer({ canvas: document.querySelector('#world') })
    reflections(assets, renderer)
    const draw = finaleStage(renderer, assets)
    const ui = finaleUI({ drawFinale: draw }, { play() {}, stopPreview() {} }, () => {})
    let scene, camera
    const render = renderer.render.bind(renderer)
    renderer.render = (s, c) => {
      render(s, c)
      scene = s
      camera = c
    }
    const p = new T.Vector3()
    const kits = roles
      ? characterPoses
          .filter(({ role }) =>
            ['Samurai', 'Toymaker', 'ChristmasElf', 'Claus', 'Elf', 'Farmer', 'Executive'].includes(
              role,
            ),
          )
          .map(({ role, sex }) => withRole({}, role, sex))
      : outfits.slice(0, 2).map(({ kit }) => kit)
    for (const kit of kits) if (!(await prepareRole(kit))) throw Error('Missing ' + kit.role)
    window.checkWinner = () => {
      renderer.setSize(innerWidth, innerHeight)
      const errors = []
      for (const [i, kit] of kits.entries()) {
        const seat = i % 2
        const name = seat ? 'Kite' : 'WWWWWWWWWWWWWWWW · 8'
        const cast = {
          label: 'Survivors win',
          tally: 'Infected',
          previous: 0,
          winner: { seat, name, kit, squad: 'Bravo 4' },
          loser: { seat: 1 - seat, name: 'Guest' },
        }
        for (const t of [0.415, 0.505, 0.53, 0.71, 1.17, 1.48, 2.15]) {
          ui.draw(cast, reveal + t, t === 1.48)
          const body = scene.children.find((o) => o.visible && o.getObjectByName('Pelvis'))
          if (roles && body.getObjectByName(kit.rig)?.userData.role !== kit.role)
            throw Error('Winner did not wear ' + kit.role)
          const labels = [
            '.match-summary',
            '.match-star',
            '.match-star span',
            '#match-finale button',
          ].map((key) => document.querySelector(key).getBoundingClientRect())
          body.traverseVisible((o) => {
            if (!o.isMesh) return
            for (let i = 0; i < o.geometry.attributes.position.count; i++) {
              o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld).project(camera)
              const x = ((1 + p.x) * innerWidth) / 2,
                y = ((1 - p.y) * innerHeight) / 2
              if (
                !(x > 0 && y > 0 && x < innerWidth && y < innerHeight) ||
                labels.some(
                  (r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1,
                )
              ) {
                errors.push({ role: kit.role, seat, t, mesh: o.name, x, y })
                break
              }
            }
          })
        }
      }
      return errors
    }
  }, process.argv.includes('--roles'))
  const issues = []
  for (const [width, height] of [
    [320, 320],
    [390, 844],
    [480, 320],
    [568, 320],
    [720, 340],
    [721, 340],
    [768, 1024],
    [1024, 768],
    [1100, 720],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const errors = await page.evaluate(() => window.checkWinner())
    if (errors.length) issues.push({ width, height, errors })
  }
  assert.deepEqual(issues, [])
  console.log(
    'Winner rig, clothing, boots and hands clear the frame and both plates on eleven viewports.',
  )
} finally {
  await done()
}
