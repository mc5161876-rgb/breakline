import assert from 'node:assert/strict'
import { setup } from './browser.js'

// A fixed orthographic sight line makes each half of the image an exact
// reference. The left half is a wall and the right half is an open doorway.
const { url, tab, done } = await setup()
try {
  const page = await tab(480, 360)
  await page.route('**/client.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  )
  await page.goto(url)
  const samples = await page.evaluate(async () => {
    const T = await import('./three.js')
    const { loadKit, actor } = await import('./loadout.js')
    const { wallMask, barrier } = await import('./gear-cover.js')
    const { panelBoards } = await import('./vault-panels.js')
    const panels = [{ x: 0, z: 0, w: 0.12, d: 2.4, y: 0, h: 2.4 }]
    const shutter = barrier({ boxes: [], panels, boards: panelBoards(panels) })
    const observer = { x: 1, y: 1.6, z: 0 }
    const p = { hp: 100, x: -0.4, z: -0.6, y: 0 }
    const intact = [3, 3, 3, 3, 3, 3]
    const broken = [3, 0, 3, 3, 3, 3]
    if (!shutter(observer, p, intact) || shutter(observer, p, broken))
      throw Error('A broken lane must release its mask immediately')
    const nextLane = shutter(observer, { ...p, z: 0.6 }, broken)
    if (nextLane?.d !== 1.2 || shutter({ ...observer, x: -1 }, p, intact))
      throw Error('Only intact lanes between the camera and player may clip')
    const assets = await loadKit()
    const renderer = new T.WebGLRenderer()
    const width = 320,
      height = 240
    renderer.setSize(width, height)
    const camera = new T.OrthographicCamera(-1.6, 1.6, 2.3, -0.1, 0.01, 8)
    camera.position.z = 2
    const scene = new T.Scene()
    const root = new T.Group()
    const draw = actor(root, assets, 3)
    const panel = { x: -1.5, y: 0, z: 0, w: 3, h: 2.42, d: 0.2 }
    const find = barrier({ boxes: [panel] })
    const mask = wallMask(renderer)
    const wall = new T.Mesh(
      new T.BoxGeometry(3, 2.42, 0.2),
      new T.MeshBasicMaterial({ color: 0x171822 }),
    )
    wall.position.set(-1.5, 1.21, 0)
    const pulse = new T.Mesh(new T.OctahedronGeometry(0.1), new T.MeshBasicMaterial())
    pulse.position.set(-0.3, 1, 0.53)
    scene.add(root, wall, pulse, new T.HemisphereLight(0xffffff, 0xffffff, 2))
    const gl = renderer.getContext()
    function pixels() {
      renderer.render(scene, camera)
      const data = new Uint8Array(width * height * 4)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return new Uint32Array(data.buffer)
    }
    root.visible = pulse.visible = false
    const empty = pixels()
    root.visible = true
    const results = []
    let time = 0
    for (const [weapon, crouch, t, seat] of [
      ['Delta', 1, 1, 0],
      ['Ridge', 0, 1, 1],
      ['Sabre', 1, 1, 0],
      ['Undertow', 1, 0.48, 0],
      ['Shear', 0, 0.48, 0],
    ]) {
      const knife = weapon !== 'Delta' && weapon !== 'Ridge'
      const p = {
        x: -0.12,
        y: 0,
        z: -0.43,
        yaw: Math.PI,
        pitch: 0,
        gait: 0,
        seat,
        hp: 100,
        on: true,
        vy: 0,
        crouch,
        knife,
        karambit: knife && weapon !== 'Sabre',
        swingProgress: t,
        swingReverse: !!seat,
        reloadProgress: 1,
        appearance: { style: weapon, blade: weapon, ring: weapon },
      }
      draw(p, (time += 620))
      pulse.visible = !knife
      const raw = pixels()
      mask.apply(root, p, null, pulse)
      const original = pixels()
      mask.restore()
      const programs = renderer.info.programs.length
      const planes = mask.apply(root, p, find(camera.position, p), pulse)
      const clipped = pixels()
      mask.restore()
      const reset = pixels()
      if (renderer.info.programs.length !== programs) throw Error(weapon + ' compiled during peek')
      if (!planes || renderer.localClippingEnabled || gl.getError()) throw Error(weapon)
      let leaked = 0,
        ghost = 0,
        visible = 0,
        changed = 0,
        unrestored = 0
      for (let i = 0; i < original.length; i++) {
        if (raw[i] !== reset[i]) unrestored++
        if (i % width < width / 2) {
          if (original[i] !== empty[i]) ghost++
          if (clipped[i] !== empty[i]) leaked++
        } else {
          if (original[i] !== empty[i]) visible++
          if (original[i] !== clipped[i]) changed++
        }
      }
      results.push({ weapon, leaked, ghost, visible, changed, unrestored })
    }
    return results
  })
  console.table(samples)
  for (const result of samples) {
    assert.ok(result.visible > 200)
    assert.equal(result.changed, 0)
    assert.equal(result.leaked, 0)
    assert.equal(result.unrestored, 0)
  }
  assert(samples.every((r) => r.ghost > 0))
} finally {
  await done()
}
