import assert from 'node:assert/strict'
import { curvedMs } from '../public/inspect.js'
import { swingTicks } from '../public/duel.js'
const settle = Math.ceil((swingTicks * 1.56) / 2)
import { setup } from './browser.js'

const { url, tab, done } = await setup()
const directory = process.env.FRAMES
const capture = !!directory && process.argv.includes('--capture')
const width = 1280
const height = 720
try {
  const p = await tab(width, height)
  const start = Date.now()
  await p.clock.install({ time: new Date(start) })
  await p.goto(url)
  await p.waitForSelector('#practice:visible')
  await p.evaluate(async () => {
    const { Scene, Vector3 } = await import('/three.js')
    const after = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (scene.getObjectByName('Left')) window.pass = { scene, camera }
      after.call(this, renderer, scene, camera, ...args)
    }
    const v = new Vector3()
    window.pose = (name) => {
      const { scene, camera } = window.pass
      const model = scene.getObjectByName(name)
      const bounds = [1, 1, -1, -1]
      if (['Knife', 'Karambit'].includes(name))
        model.traverseVisible((m) => {
          if (!m.isMesh) return
          const pos = m.geometry.attributes.position
          for (let i = 0; i < pos.count; ++i) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).project(camera)
            bounds[0] = Math.min(bounds[0], v.x)
            bounds[1] = Math.min(bounds[1], v.y)
            bounds[2] = Math.max(bounds[2], v.x)
            bounds[3] = Math.max(bounds[3], v.y)
          }
        })
      const hand = scene.getObjectByName('Right').children[0]
      const free = scene.getObjectByName('Free')
      return {
        free: free.visible,
        supported: scene.getObjectByName('Left').visible,
        loop: hand.morphTargetInfluences[hand.morphTargetDictionary.Loop],
        open: hand.morphTargetInfluences[hand.morphTargetDictionary.Release],
        bounds,
        on: model.visible,
        matrix: model.matrixWorld.toArray(),
        angle: model.rotation.x,
      }
    }
  })
  await p.keyboard.press('p')
  await p.waitForSelector('#hud:visible')
  await p.waitForFunction(() => window.pass)
  await p.clock.pauseAt(new Date(start + 60000))
  let frame = 0
  const frames = []
  const sample = async (name) => p.evaluate((name) => window.pose(name), name)
  async function run(name, count, record, swapping = false) {
    const rate = capture && record ? 60 : 30
    count *= rate / 30
    for (let f = 0; f < count; f++) {
      await p.clock.runFor(Math.round(((f + 1) * 1000) / rate) - Math.round((f * 1000) / rate))
      // Keep the simulated input stream under the room's real-time message limit.
      await p.waitForTimeout(17)
      const pose = await sample(name)
      // The outgoing model lowers for 86 ms on a knife switch.
      if (swapping && ((f + 1) * 1000) / rate < 86) assert(!pose.on, 'previous item lowers first')
      if (!swapping || ((f + 1) * 1000) / rate > 105) assert(pose.on, name + ' visible in game')
      frames.push(pose)
      if (capture && record) {
        await p.screenshot({ path: directory + '/' + String(frame++).padStart(4, '0') + '.png' })
      }
    }
  }
  for (const [key, name] of [
    ['2', 'Delta'],
    ['1', 'Ember'],
    ['4', 'Quarry'],
    ['3', 'Ridge'],
    ['3', 'Knife'],
    ['6', 'Karambit'],
  ]) {
    const blade = ['Knife', 'Karambit'].includes(name)
    const curved = name === 'Karambit'
    const complete = blade ? Math.ceil((curvedMs * 30) / 1000) + 5 : 51
    const record = blade || key === '3'
    if (!blade) await p.keyboard.press('b')
    await p.keyboard.press(key)
    if (!blade) await p.keyboard.press('Enter')
    await run(name, 10, record, blade)
    const rest = await sample(name)
    assert.equal(rest.free, blade, 'Dedicated open glove on both knives')
    assert.equal(rest.supported, !blade, 'Only one left hand is visible')
    assert.equal(rest.loop, Number(name === 'Karambit'))
    frames.length = 0
    await p.keyboard.press('i')
    await run(name, complete, record)
    const moved = () =>
      frames.some((f) => f.matrix.some((v, i) => Math.abs(v - rest.matrix[i]) > 0.1))
    const returned = () => frames.at(-1).matrix.every((v, i) => Math.abs(v - rest.matrix[i]) < 1e-5)
    assert.ok(moved() && returned(), name + ' should move and settle on inspect')
    if (name === 'Karambit') {
      assert.ok(Math.max(...frames.map((f) => f.angle)) - rest.angle > 12.55)
      const rate = capture ? 60 : 30
      const held = frames.slice(Math.ceil(0.78 * rate), Math.floor(3.7 * rate))
      assert(
        held.every(
          (f) =>
            f.open === 0 &&
            f.bounds[2] - f.bounds[0] > 0.51 &&
            f.bounds[1] > -0.81 &&
            f.bounds[3] > 0.075,
        ),
        'close-up holds the whole finish in view',
      )
      assert(
        held.some((f) =>
          f.matrix.slice(0, 12).some((n, j) => Math.abs(n - held[0].matrix[j]) > 0.08),
        ),
        'slow angle change during the hold',
      )
      assert.equal(rest.open, 0)
      assert.ok(frames.every((f) => f.loop === 1 && f.free && !f.supported))
      assert.ok(frames.some((f) => f.open > 0.97))
      assert.equal(frames.at(-1).open, 0)
    }
    if (blade) {
      const limit = () => Math.max(...frames.flatMap((f) => f.bounds).map(Math.abs))
      const worst = () => frames.findIndex((f) => f.bounds.some((n) => Math.abs(n) >= limit()))
      console.log(
        name,
        'inspection bounds',
        limit().toFixed(3),
        worst(),
        frames[worst()].bounds.map((n) => n.toFixed(3)),
      )
      assert.ok(limit() < 1, name + ' in frame during inspection')
      frames.length = 0
      await p.keyboard.press('j')
      await run(name, settle, record)
      console.log(
        name,
        'swing bounds',
        limit().toFixed(3),
        worst(),
        frames[worst()].bounds.map((n) => n.toFixed(3)),
      )
      assert.ok(limit() < 1, name + ' in frame during swing')
      assert.ok(moved() && returned(), name + ' should move and settle on swing')
    }
    // Keep the recorded reel as a single clean inspection per item. During
    // verification, restart mid-animation and again before each blend ends.
    if (!capture) {
      frames.length = 0
      await p.keyboard.press('i')
      await run(name, curved ? 8 : 24, false)
      const height = (pose) => Math.abs(pose.matrix[13] - rest.matrix[13])
      const raised = height(frames.at(-1))
      assert(raised > 0.45)
      for (let replay = 0; replay < 4; replay++) {
        const before = frames.at(-1)
        await p.keyboard.press('i')
        await p.clock.runFor(16)
        const after = await sample(name)
        assert(Math.abs(height(after) - height(before)) < raised * 0.22, name + ' smooth reset')
        if (name === 'Karambit' && replay === 0) {
          assert(before.open > 0.96 && after.open > 0.9)
          assert(Math.abs(after.angle - before.angle) < 0.5)
        }
        await run(name, 3, false)
      }
      if (curved) {
        const track = frames.slice(8)
        assert(
          track.every((f, i) => !i || Math.abs(f.angle - track[i - 1].angle) < 1.95) &&
            track.at(-1).angle > track[0].angle + Math.PI,
          'repeating during a spin carries its momentum into the next flourish',
        )
        await run(name, 5, false)
        assert(frames.at(-1).open > 0.96, 'last restart crosses the middle of the opening')
        await run(name, 15, false)
      } else {
        assert(height(frames.at(-1)) < raised * 0.4, name + ' every key press restarts inspection')
        await run(name, 18, false)
      }
      assert(height(frames.at(-1)) > raised * 0.9, name + ' last press replays the full inspection')
      if (curved) assert.equal(frames.at(-1).open, 0)
      await run(name, curved ? complete - 22 : blade ? complete - 17 : 27, false)
      assert(returned(), name + ' no queued inspections')
      if (blade) assert(frames.every((f) => f.bounds.every((v) => Math.abs(v) < 1)))
    }
    console.log(name, 'passed')
  }
  if (capture) console.log(frame, 'frames')
  // A mid-spin input used to jump to idle for one frame. Check both hands and
  // the ring at the interruption, followed by another swing as soon as it ends.
  await p.setViewportSize({ width: 709, height: 743 })
  await run('Karambit', 3, false)
  const rest = await sample('Karambit')
  frames.length = 0
  await p.keyboard.press('i')
  await run('Karambit', 8, false)
  const mid = frames.at(-1)
  assert(mid.open > 0.96)
  await p.keyboard.press('j')
  await p.clock.runFor(16)
  const next = await sample('Karambit')
  assert(Math.abs(next.angle - mid.angle) < 0.5 && next.open > 0.9)
  assert(next.matrix.every((v, i) => Math.abs(v - mid.matrix[i]) < 0.5))
  // Inspecting during a swing must not cancel the swing or queue a replay.
  await p.keyboard.press('i')
  await run('Karambit', settle, false)
  assert(frames.at(-1).matrix.every((v, i) => Math.abs(v - rest.matrix[i]) < 1e-5))
  await p.keyboard.press('j')
  await run('Karambit', settle, false)
  assert(frames.every((f) => f.bounds.every((v) => Math.abs(v) < 1)))
  assert(frames.at(-1).matrix.every((v, i) => Math.abs(v - rest.matrix[i]) < 1e-5))
  // Interrupt the return from a restarted spin in a narrow window.
  frames.length = 0
  await p.keyboard.press('i')
  await run('Karambit', 8, false)
  await p.keyboard.press('i')
  await run('Karambit', 2, false)
  await p.keyboard.press('j')
  await run('Karambit', settle, false)
  assert(frames.every((f) => f.bounds.every((v) => Math.abs(v) < 1)))
  assert(frames.at(-1).matrix.every((v, i) => Math.abs(v - rest.matrix[i]) < 1e-5))
  for (const key of ['3', '6', 'q', '3']) {
    await p.keyboard.press(key)
    await p.clock.runFor(23)
  }
  await run('Knife', 12, false)
  assert(!(await sample('Karambit')).on)
  console.log('Narrow window, continuous interruption, second swing and rapid swaps passed')
} finally {
  await done()
}
