// Redraw some character portraits in the wardrobe sheet, with the fitting room's own stage.
// node test/character-portraits.js Beekeeper Cardboard
// PREVIEW=folder also saves each one large, from the front, side and back.
import { writeFile, readFile } from 'node:fs/promises'
import { setup } from './browser.js'
import { characterPoses } from '../public/wardrobe.js'

const names = process.argv.slice(2)
const file = new URL('../public/wardrobe-portraits.jpg', import.meta.url)
const { url, tab, done } = await setup()
try {
  const page = await tab(960, 1000)
  await page.route('**/studio', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const old = (await readFile(file)).toString('base64')
  const out = await page.evaluate(
    async ({ names, poses, old, large }) => {
      const T = await import('/three.js')
      const { actor, loadKit, reflections } = await import('/loadout.js')
      const { wardrobeStage } = await import('/wardrobe-stage.js')
      const { prepareRole } = await import('/role-models.js')
      const { withRole } = await import('/wardrobe.js')
      const assets = await loadKit()
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(innerWidth, innerHeight)
      renderer.shadowMap.enabled = true
      renderer.toneMapping = T.ACESFilmicToneMapping
      const light = new T.Scene()
      reflections(light, renderer)
      assets.environment = light.environment
      const draw = wardrobeStage(renderer, assets, actor)
      const image = new Image()
      image.src = 'data:image/jpeg;base64,' + old
      await image.decode()
      const sheet = document.createElement('canvas')
      sheet.width = image.width
      sheet.height = image.height
      const g = sheet.getContext('2d')
      g.drawImage(image, 0, 0)
      const shots = {}
      const shoot = (look, options, width, height) => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        // The first draw only sets up the pose the stage eases from.
        for (let i = 0; i < 2; i++)
          draw({
            area: { width, height, left: 0, top: 0 },
            wardrobe: look,
            style: 'Delta',
            tilt: 0,
            zoom: 1,
            time: 1000,
            thumbnail: canvas,
            relaxed: 1,
            ...options,
          })
        return canvas
      }
      for (const name of names) {
        const at = poses.findIndex((pose) => pose.role === name)
        if (at < 0) throw new Error('No outfit called ' + name)
        const { role, sex } = poses[at]
        const look = withRole({}, role, sex)
        if (!(await prepareRole(look))) throw new Error('No model for ' + name)
        const tile = 14 + 11 + at // after the original heads and the blades
        g.drawImage(shoot(look, { portrait: true, angle: 0.6 }, 960, 616), 240 * (tile % 5), 154 * Math.floor(tile / 5), 240, 154)
        if (large)
          for (const [view, angle] of Object.entries({ front: 0.3, side: 1.5, back: 3.4 }))
            shots[name + '-' + view] = shoot(look, { angle }, 640, 900).toDataURL('image/png')
      }
      return { sheet: sheet.toDataURL('image/jpeg', 0.92), shots }
    },
    { names, poses: characterPoses, old, large: !!process.env.PREVIEW },
  )
  const data = (url) => Buffer.from(url.split(',')[1], 'base64')
  await writeFile(process.env.PORTRAITS ?? file, data(out.sheet))
  for (const [name, shot] of Object.entries(out.shots))
    await writeFile(`${process.env.PREVIEW}/${name}.png`, data(shot))
} finally {
  await done()
}
