// Exercise the actual fitted meshes, textures and shaders. Uniform values
// alone cannot tell whether a dark fabric or a cheek passed a colour mask.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(600, 720)
  await page.route('**/studio', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const checks = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { loadKit, firstPerson } = await import('/loadout.js')
    const { withRole } = await import('/wardrobe.js')
    const { prepareRole } = await import('/role-models.js')
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(600, 720)
    renderer.autoClear = false
    const view = firstPerson(new T.Scene(), renderer, await loadKit(), 'Delta', false)
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 720
    const g = canvas.getContext('2d', { willReadFrequently: true })
    const checks = []
    // Average a patch within the garment or the skin, away from seams.
    // A fixed pose keeps the same patch in view through every wardrobe swap.
    function brightness([x, y, w = 18, h = 14]) {
      const { data } = g.getImageData(x, y, w, h)
      let sum = 0
      for (let i = 0; i < data.length; i += 4)
        sum += 0.3 * data[i] + 0.6 * data[i + 1] + 0.1 * data[i + 2]
      return Math.round(sum / (w * h))
    }
    const poses = {
      front: { angle: 0, zoom: 1, relaxed: 1 },
      portrait: { portrait: true, angle: 0.24, zoom: 1, relaxed: 1 },
      arms: { angle: -0.91, zoom: 1.6, relaxed: 0 },
      side: { angle: 1.59, zoom: 1.01, relaxed: 1 },
    }
    async function check(role, sex, pose, regions) {
      const kit = withRole({}, role, sex)
      if (!(await prepareRole(kit))) throw Error('Missing ' + role)
      const readings = new Map(Object.keys(regions).map((name) => [name, []]))
      for (const [skin, suit] of [
        ['Ivory', 'Standard'],
        ['Ebony', 'Standard'],
        ['Ebony', 'Glacier'],
      ]) {
        view.fittingRoom({
          area: { left: poses[pose].portrait ? 0 : -54, top: 0, width: 600, height: 720 },
          wardrobe: { ...kit, skin, suit },
          style: 'Delta',
          ...poses[pose],
          tilt: 0,
          time: 0,
        })
        g.drawImage(renderer.domElement, 0, 0)
        for (const [name, area] of Object.entries(regions))
          readings.get(name).push(brightness(area))
      }
      for (const [region, values] of readings)
        checks.push({ label: role + ' ' + sex, region, values })
    }
    await check('Football', 'Female', 'portrait', { forehead: [327, 192] })
    await check('Football', 'Female', 'arms', { forearm: [130, 442, 40, 20] })
    await check('Farmer', 'Male', 'portrait', { cheek: [221, 342], straw: [90, 288, 40, 40] })
    await check('Farmer', 'Female', 'portrait', { cheek: [271, 291], straw: [122, 249, 40, 40] })
    await check('Farmer', 'Male', 'arms', { forearm: [126, 491, 31, 20] })
    await check('Farmer', 'Female', 'arms', { forearm: [117, 449, 33, 19] })
    await check('Infantry', 'Female', 'portrait', {
      webbing: [172, 435, 38, 32],
      cheek: [286, 256],
    })
    await check('Samurai', 'Male', 'portrait', {
      cheek: [219, 401],
      crest: [242, 293, 42, 18],
      plate: [208, 592, 30, 20],
    })
    await check('Samurai', 'Female', 'portrait', { forehead: [319, 302, 28, 14] })
    await check('Ninja', 'Male', 'portrait', { brow: [291, 243, 16, 19], sleeve: [400, 473] })
    await check('Ninja', 'Female', 'portrait', { cheek: [282, 340], sleeve: [435, 532] })
    await check('Commando', 'Female', 'portrait', { forehead: [317, 205, 32, 13] })
    // Check the holiday and ranger outfits away from trim and embroidery.
    await check('ChristmasElf', 'Male', 'front', { sleeve: [215, 246, 16, 18], boot: [224, 637] })
    await check('ChristmasElf', 'Female', 'front', { hem: [268, 324, 17, 26] })
    await check('Toymaker', 'Male', 'front', { forearm: [178, 335, 14, 17], boot: [227, 639] })
    await check('Toymaker', 'Female', 'front', { trousers: [263, 419] })
    await check('Elf', 'Female', 'front', { hem: [252, 349], boot: [232, 635, 10, 24] })
    await check('Claus', 'Female', 'arms', { sleeve: [146, 469, 52, 34] })
    await check('Executive', 'Male', 'portrait', { cheek: [231, 273], beard: [265, 371] })
    await check('Executive', 'Female', 'portrait', { cheek: [281, 261], lapel: [354, 515] })
    await check('Executive', 'Male', 'side', { hem: [264, 374], boot: [311, 676] })
    await check('Farmer', 'Male', 'side', { boot: [255, 601, 28, 37] })
    await check('Claus', 'Female', 'side', { trousers: [244, 368, 36, 17] })
    await check('Claus', 'Male', 'side', { trousers: [290, 459, 48, 30] })
    renderer.dispose()
    return checks
  })
  for (const { label, region, values } of checks) {
    const [light, dark, dyed] = values
    const sample = label + ' ' + region + ' (' + values.join(', ') + ')'
    if (['webbing', 'sleeve', 'hem', 'lapel', 'plate'].includes(region)) {
      assert.ok(Math.abs(light - dark) < 8, 'skin changed ' + sample)
      assert.ok(dyed - dark > (region === 'webbing' ? 42 : 110), 'fabric ignored dye on ' + sample)
    } else if (region === 'trousers') {
      assert.ok(
        Math.abs(light - dark) < 8 && dyed > 12 && dyed < 120,
        'lost dark trousers on ' + sample,
      )
    } else if (['straw', 'boot', 'beard', 'crest'].includes(region)) {
      assert.ok(Math.max(...values) - Math.min(...values) < 8, 'recoloured ' + sample)
    } else {
      assert.ok(light - dark > 65, 'skin ignored tone on ' + sample)
      assert.ok(Math.abs(dyed - dark) < 8, 'clothing recoloured skin on ' + sample)
    }
  }
  console.log(checks.length, 'skin and clothing regions checked in three outfits each.')
} finally {
  await done()
}
