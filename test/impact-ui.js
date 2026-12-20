import assert from 'node:assert/strict'
import { setup } from './browser.js'

// Render real maps and server traces with a controlled clock. To inspect the
// same frames visually, point IMPACT_FRAMES to an existing temporary directory.
const { url, tab, done } = await setup()
try {
  const page = await tab(960, 540)
  await page.route(url + '/impact-review', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script><style>body{margin:0}</style>',
    }),
  )
  await page.goto(url + '/impact-review')
  await page.evaluate(async () => {
    const T = await import('/three.js')
    const { maps } = await import('/maps.js')
    const { trace, eye } = await import('/arena.js')
    const { buildLandscape } = await import('/landscape.js')
    const { loadCenter } = await import('/scene.js')
    const { impactFX } = await import('/impact-fx.js')
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(innerWidth, innerHeight)
    document.body.append(renderer.domElement)
    const scene = new T.Scene(),
      land = new T.Group(),
      camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.04, 170)
    const sun = new T.DirectionalLight(),
      hemi = new T.HemisphereLight(),
      center = await loadCenter()
    scene.add(sun, hemi, land)
    const contacts = []
    const draw = impactFX(scene, (kind, point) => contacts.push({ kind, point })),
      mesh = scene.getObjectByName('Arena impacts')
    const state = { epoch: 1, players: [{ shot: 0 }, { shot: 0 }] }
    let clear
    window.load = (map) => {
      contacts.length = 0
      if (map !== state.map) {
        clear?.()
        state.map = map
        clear = buildLandscape(land, maps[map], center, sun, hemi)
      }
      draw(state, 0, 0)
      return mesh.visible
    }
    window.aim = (from, to) => {
      camera.position.fromArray(from)
      camera.lookAt(...to)
      for (const player of state.players)
        Object.assign(player, { x: from[0], y: from[1] - eye, z: from[2], map: state.map })
      const ray = new T.Vector3().fromArray(to).sub(camera.position).normalize()
      return trace(state.players[0], null, ray.toArray())
    }
    window.shoot = (impact, index = 0) => {
      state.players[index].shot++
      state.players[index].impact = impact
      draw(state, 0, 0)
    }
    window.frame = (time = 0, seat = 0) => {
      draw(state, time, seat)
      renderer.render(scene, camera)
      const gl = renderer.getContext()
      const pixels = new Uint8Array(24 * 24 * 4)
      gl.readPixels(
        innerWidth / 2 - 12,
        innerHeight / 2 - 12,
        24,
        24,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      )
      const { position, color, uv } = mesh.geometry.attributes
      const verts = Array.from({ length: 4 }, (_, i) =>
        new T.Vector3().fromBufferAttribute(position, i),
      )
      const normal = T.Triangle.getNormal(...verts.slice(0, 3), new T.Vector3())
      return {
        events: contacts.length,
        first: contacts[0],
        finite: position.array.every(Number.isFinite),
        pixels: Array.from(pixels),
        quads: mesh.geometry.drawRange.count / 6,
        alpha: color.getW(0),
        kind: Math.floor(uv.getX(0) * 4),
        center: verts
          .reduce((a, b) => a.add(b), new T.Vector3())
          .multiplyScalar(0.25)
          .toArray(),
        normal: normal.toArray(),
        calls: renderer.info.render.calls,
      }
    }
    window.reset = () => {
      state.epoch++
      draw(state, 0, 0)
      return mesh.visible
    }
    window.flood = (hit) => {
      const start = performance.now()
      for (let i = 0; i < 120; i++) shoot(hit, i % 2)
      return (performance.now() - start) / 120
    }
  })
  const snap = async (name) => {
    if (process.env.IMPACT_FRAMES)
      await page.screenshot({ path: process.env.IMPACT_FRAMES + '/' + name + '.png' })
  }
  const frame = (t) => page.evaluate((time) => frame(time), t)
  const load = (map) => page.evaluate((map) => load(map), map)
  const aim = (from, to) => page.evaluate(([from, to]) => aim(from, to), [from, to])
  const shoot = (impact, i = 0) => page.evaluate(([hit, i]) => shoot(hit, i), [impact, i])
  const reset = () => page.evaluate(() => reset())
  const cases = [
    ['spillway', 'paint', [0.48, 1.62, 12.9], [0.48, 1.44, 9.775], 1],
    ['spillway', 'number', [1.1, 1.62, 12.9], [1.1, 1.54, 9.775], 1],
    ['spillway', 'concrete', [0.1, 1.62, 4], [0.1, 1.44, 1.5], 0],
    ['spillway', 'ramp', [9, 3, 10], [9, 1, 8.5], 0],
    ['mercato', 'oak', [-1.8, 1.15, 8.1], [-1.8, 0.82, 5.75], 2],
    ['mercato', 'ceiling', [0, 1.4, 0.75], [0, 2.92, 0], 2],
    ['mercato', 'paving', [0, 1.62, 0.68], [0, 0, -0.6], 0],
    // Painted steel on the back of car A, clear of the ladder and side door.
    ['highline', 'rail', [-2.82, 1.62, 13.2], [-2.82, 1.33, 9], 1],
  ]
  for (const [map, label, from, to, kind] of cases) {
    assert.equal(await load(map), false)
    const hit = await aim(from, to)
    const baseline = await frame()
    await shoot({ ...hit, hit: true })
    await shoot({ ...hit, distance: 100 })
    assert.equal((await frame()).quads, 0)
    await shoot(hit, 1)
    const peak = await frame(0.045)
    await snap(label + '-burst')
    assert.equal(peak.kind, kind, label)
    assert.ok(peak.finite)
    assert.equal(peak.events, 1)
    assert.equal(peak.first.kind, ['stone', 'steel', 'wood'][kind])
    const { x, y, z } = peak.first.point
    assert.ok(Math.hypot(x - peak.center[0], y - peak.center[1], z - peak.center[2]) < 0.003)
    assert.equal(peak.calls, baseline.calls + 1)
    assert.ok(peak.quads >= 8)
    assert.ok(Math.hypot(...peak.center.map((v, i) => v - hit.point[i])) < 0.24)
    const mark = await frame(0.55)
    assert.equal(mark.quads, 1)
    const changed = mark.pixels.filter((v, i) => Math.abs(v - baseline.pixels[i]) > 15).length
    assert.ok(changed > 15, label + ' did not leave a visible mark')
    const toward =
      label === 'ceiling'
        ? [0, -1, 0]
        : label === 'paving'
          ? [0, 1, 0]
          : label === 'ramp'
            ? [0, 7, 2]
            : [0, 0, 1]
    const alignment =
      mark.normal.reduce((sum, n, i) => sum + n * toward[i], 0) / Math.hypot(...toward)
    assert.ok(alignment > 0.999, label + ' normal')
    assert.deepEqual(mark.center, peak.center)
    await snap(label + '-mark')
    const fading = await frame(7.35)
    assert.ok(fading.alpha < mark.alpha && fading.alpha > 0)
    const expired = await frame(3)
    assert.equal(expired.events, 1)
    assert.equal(expired.quads, 0)
    assert.equal(expired.calls, baseline.calls)
    const cost = await page.evaluate((hit) => flood(hit), hit)
    console.log(label, 'average burst update', cost.toFixed(3), 'ms')
    const full = await frame()
    assert.ok(full.finite)
    assert.equal(full.events, 121)
    assert.equal(full.quads, 192)
    assert.equal((await frame(0.6)).quads, 48)
    if (label === 'ramp') assert.equal(await load('mercato'), false)
    assert.equal(await reset(), false)
    assert.equal((await frame()).quads, 0)
  }
} finally {
  await done()
}
