import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  for (const fallback of [false, true]) {
    const page = fallback ? await tab(390, 844) : await tab(850, 480)
    await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
    await page.goto(url)
    const stats = await page.evaluate(async (fallback) => {
      const kit = await import('/loadout.js')
      const { makeScene, loadCenter } = await import('/scene.js')
      const { spawn, eye } = await import('/arena.js')
      const { Scene } = await import('/three.js')
      const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
      const world = document.querySelector('#world')
      if (fallback) {
        const context = world.getContext.bind(world)
        world.getContext = (name, options) => context(name, { ...options, antialias: false })
      }
      const game = makeScene(world, pilot, { ...kit, assets, name: 'Delta' }, 'flare')
      const cam = { ...spawn(0, 'flare'), y: eye, hp: 100, lower: 1 }
      const reverse = { ...cam, seat: 1 }
      const q = {
        ...spawn(0, 'flare'),
        seat: 2,
        hp: 100,
        yaw: Math.PI,
        appearance: { style: 'Delta', wardrobe: { rig: 'Harbor' } },
      }
      const screen = document.createElement('canvas')
      screen.width = 150
      screen.height = 102
      const ctx = screen.getContext('2d', { willReadFrequently: true })
      let badge
      const after = Scene.prototype.onAfterRender
      Scene.prototype.onAfterRender = function (...args) {
        if (this.fog) badge = !!this.getObjectByName('Ally 2')?.visible
        after.apply(this, args)
      }
      function read(view, players, mode = 'elimination') {
        game.render(view, players, 1000, 0, null, false, { mode }, 0)
        ctx.drawImage(world, (150 - world.width) / 2, (102 - world.height) / 2)
        return ctx.getImageData(0, 0, 150, 102).data
      }
      function delta(a, b) {
        let sum = 0
        for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
        return sum
      }
      // The same actor switches sides when replay or spectator cameras change.
      const ratios = [0.045, 0.3, 0.55, 0.94].map((distance) => {
        q.z = cam.z - distance
        const back = read(cam, []),
          full = read(reverse, [q]),
          soft = read(cam, [q])
        const marked = badge
        // A replay may draw onto the previous frame. Repeating an identical
        // pose must not accumulate an earlier frame through canvas alpha.
        const repeat = read(cam, [q])
        const restored = read(reverse, [q]),
          body = delta(full, back)
        return {
          distance,
          body,
          marked,
          restoredBadge: badge,
          fraction: delta(soft, back) / body,
          ghost: delta(soft, repeat) / body,
          leak: delta(full, restored) / body,
        }
      })
      q.z = cam.z - 0.3
      const hostile = read(reverse, [q])
      const friend = read(reverse, [q], 'infected')
      const converted = read({ ...reverse, infected: true }, [q], 'infected')
      const allegiance = delta(hostile, converted) / delta(hostile, friend)
      // Both participants wear the same rig and weapon. Passing through
      // one never fades the second or the local hands, even on a seek.
      q.z = cam.z - 0.04
      const twin = { ...q, z: cam.z - 3, seat: 3 }
      const pov = { ...cam, lower: 0 }
      const solo = read(pov, [twin]),
        overlap = read(pov, [q, twin])
      const shared = delta(solo, overlap) / delta(solo, read(pov, []))
      const opponent = { ...q, seat: 1, z: cam.z - 0.3 }
      const duel = read(cam, opponent)
      read(cam, [q])
      const duelLeak = delta(duel, read(cam, opponent))
      // A long barrel can reach the eye before the body gets close.
      Object.assign(q, {
        x: cam.x - 0.102,
        z: cam.z - 1.329,
        pitch: 0.22,
        kick: 1,
        appearance: { style: 'Ridge' },
      })
      const bright = (pixels) => {
        let n = 0
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i] > 235 && pixels[i + 1] > 208 && pixels[i + 2] > 107) n++
        return n
      }
      const pulse = bright(read(reverse, [q]))
      const faded = bright(read(cam, [q]))
      const pulseAgain = bright(read(reverse, [q]))
      return { ratios, allegiance, shared, duelLeak, pulse, faded, pulseAgain }
    }, fallback)
    console.log(
      fallback ? 'Phone single-sample' : 'Desktop',
      'ally coverage',
      stats.ratios.map((row) => Math.round(100 * row.fraction) + '%').join(', '),
    )
    for (const row of stats.ratios) {
      assert(row.body > 100000)
      assert(row.ghost < 0.005, 'stacked replay frames retain canvas alpha')
      assert(row.leak < 0.005, 'opacity retained across a POV switch')
      assert(!row.restoredBadge)
      if (row.distance > 0.15) assert(row.marked, 'teammate badge lost')
    }
    const [inside, near, mid, far] = stats.ratios.map((row) => row.fraction)
    assert(inside < 0.025 && near > 0.08 && near < 0.39 && mid > 0.4 && mid < 0.85 && far > 0.99)
    assert(stats.allegiance < 0.005 && stats.shared < 0.015 && stats.duelLeak === 0)
    assert(
      stats.pulse > 300 && stats.faded < stats.pulse * 0.15 && stats.pulseAgain === stats.pulse,
    )
    await page.close()
  }
} finally {
  await done()
}
