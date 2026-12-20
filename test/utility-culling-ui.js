// Compare actual rendered pixels and first-person overlays with and without
// view culling. Use the same moving camera, active clouds and burning patches.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  await page.route('**/effects', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(url + '/effects')
  const result = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { utilityFX } = await import('/utility-fx.js')
    const { spawn, dt } = await import('/arena.js')
    const renderer = new T.WebGLRenderer({ antialias: true })
    const gl = renderer.getContext()
    renderer.setSize(480, 270)
    const camera = new T.PerspectiveCamera(60, 16 / 9, 0.04, 170)
    const p = { ...spawn(0), y: 1.6, pitch: -0.17 }
    const effects = ['smoke', 'smoke', 'molotov', 'molotov'].map((kind, i) => ({
      kind,
      map: p.map,
      x: p.x + (i % 2 ? 1.8 : -1.8),
      y: 0,
      z: p.z - (i < 2 ? 4.25 : 3.2),
      age: 40,
      life: i < 2 ? 420 : 300,
      active: true,
      owner: i % 2,
      radius: i < 2 ? 2.65 : 2.35,
    }))
    const scene = new T.Scene()
    const control = new T.Scene()
    const draw = utilityFX(scene, null, camera)
    const reference = utilityFX(control)
    function render(world, update) {
      const veil = update(effects, p, 0, dt)
      renderer.render(world, camera)
      const pixels = new Uint8Array(480 * 270 * 4)
      gl.readPixels(0, 0, 480, 270, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return {
        pixels,
        veil,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }
    }
    const samples = []
    function compare() {
      const before = render(control, reference)
      const after = render(scene, draw)
      if (JSON.stringify(before.veil) !== JSON.stringify(after.veil))
        throw Error('Exposure changed at frame ' + samples.length)
      if (!before.pixels.every((byte, i) => byte === after.pixels[i]))
        throw Error('Pixels changed at frame ' + samples.length)
      samples.push([before.calls, after.calls, before.triangles, after.triangles])
      return after.veil
    }
    for (const yaw of [0, 0, 0.6, 1.2, Math.PI, -1, -0.3, 0, Math.PI, 0]) {
      for (const e of effects) e.age++
      camera.position.set(p.x, p.y, p.z)
      camera.rotation.set(p.pitch, yaw, 0, 'YXZ')
      const veil = compare()
      if (samples.length === 8) {
        p.x = effects[0].x
        p.z = effects[0].z
      }
      if (samples.length > 8 && veil.smoke < 0.9) throw Error('Lost in-cloud overlay')
    }
    // Reuse the same pool for a flash and the next round's fire.
    const cloud = effects[0]
    effects[0] = { ...cloud, kind: 'flash', age: 0, life: 75, exposure: [0.8] }
    for (const age of [0, 9, 42]) {
      effects[0].age = age
      const veil = compare()
      if (age === 9 && !veil.flash) throw Error('Flash exposure missing')
    }
    effects[0] = { ...cloud, kind: 'molotov', life: 300, radius: 2.35 }
    for (const age of [1, 12, 74, 293]) {
      effects[0].age = age
      camera.fov = age === 74 ? 20 : 60
      camera.updateProjectionMatrix()
      camera.rotation.set(-0.7, 0.5, 0.2, 'YXZ')
      compare()
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error('Graphics error')
    renderer.dispose()
    return samples
  })
  assert(result[0][0] > 0)
  assert.equal(result[4][1], 0)
  assert(result.some(([a, b, c, d]) => a === b && d < c))
  console.log('Matched every pixel and overlay in', result.length, 'effect views.')
} finally {
  await done()
}
