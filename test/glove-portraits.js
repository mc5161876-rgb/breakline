// Regenerate the Gear glove sheet from the same hand, UVs and shaders as the
// first-person knife preview. Rows follow wardrobeOptions.gloves in order.
import { writeFile } from 'node:fs/promises'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(648, 396)
  await page.route('**/studio', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const sheet = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { loadKit, reflections } = await import('/loadout.js')
    const { dressHands } = await import('/outfit.js')
    const { sanitizeWardrobe, wardrobeOptions } = await import('/wardrobe.js')
    const { hands } = await loadKit()
    const hand = hands.getObjectByName('Free')
    hand.visible = true
    hand.position.set(0, 0, 0)
    hand.traverse((o) => {
      if (!o.isMesh) return
      o.visible = !o.material.name.includes('Sleeve')
      if (o.morphTargetDictionary?.Curl != null)
        o.morphTargetInfluences[o.morphTargetDictionary.Curl] = 0.24
      o.castShadow = o.receiveShadow = true
    })
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(innerWidth, innerHeight)
    renderer.shadowMap.enabled = true
    const scene = new T.Scene()
    reflections(scene, renderer, 0.47)
    const key = new T.DirectionalLight(0xffefdb, 2.9)
    key.position.set(-3, 7, -6)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 })
    key.shadow.normalBias = 0.005
    const rim = new T.DirectionalLight(0xc3e6ff, 1.85)
    rim.position.set(3, 1, 4)
    scene.add(hand, key, rim, new T.HemisphereLight(0xd2e7ff, 0xd4af8d, 0.96))
    const camera = new T.PerspectiveCamera(19.3, innerWidth / innerHeight, 0.1, 30)
    camera.up.set(0.21, 0, -1)
    camera.position.set(1.8, 4.4, 2.5)
    camera.lookAt(0.52, 0, 0.1)
    const w = innerWidth / 3,
      h = innerHeight / 3
    const sheet = document.createElement('canvas')
    sheet.width = w * 3
    sheet.height = h * Math.ceil(wardrobeOptions.gloves.length / 3)
    const g = sheet.getContext('2d')
    const glow = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.68)
    glow.addColorStop(0, '#748b96')
    glow.addColorStop(1, '#162d3b')
    for (const [i, gloves] of wardrobeOptions.gloves.entries()) {
      dressHands(hand, sanitizeWardrobe({ gloves }))
      renderer.render(scene, camera)
      g.save()
      g.translate(w * (i % 3), h * Math.floor(i / 3))
      g.beginPath()
      g.rect(0, 0, w, h)
      g.clip()
      g.fillStyle = glow
      g.fillRect(0, 0, w, h)
      g.shadowColor = '#041924bd'
      g.shadowOffsetY = h * 0.035
      g.shadowBlur = h * 0.04
      g.drawImage(renderer.domElement, 0, 0, w, h)
      g.restore()
    }
    return sheet.toDataURL('image/jpeg', 0.94)
  })
  await writeFile(
    process.env.GLOVE_ART ?? new URL('../public/glove-portraits.jpg', import.meta.url),
    Buffer.from(sheet.split(',')[1], 'base64'),
  )
} finally {
  await done()
}
