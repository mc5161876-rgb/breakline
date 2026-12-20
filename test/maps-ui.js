import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { armorSpots, maps } from '../public/maps.js'
import { overview, viewsFor } from '../public/views.js'

const { url, tab, done } = await setup()
const cycle = [
  'highline',
  'summit',
  'breakwater',
  'canopy',
  'flare',
  'vault',
  'ridgeline',
  'hollow',
  'blackout',
  'noel',
  'solstice',
  'freighter',
  'oilrig',
  'spillway',
  'mercato',
]

async function player(address) {
  const p = await tab(1024, 660)
  p.setDefaultTimeout(15000)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  p.on('websocket', (socket) => {
    socket.on('framesent', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'move') p.command = m
    })
    socket.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') p.seat = m.i
      if (m.type === 'state') p.state = m
    })
  })
  await p.goto(address)
  await p.waitForSelector('#action:enabled')
  return p
}

async function until(test) {
  const end = Date.now() + 15000
  while (!test()) {
    if (Date.now() > end) throw Error('No server update for ' + test)
    await new Promise((resolve) => setTimeout(resolve, 12))
  }
}

async function checkMap(p, id) {
  const { name } = maps[id]
  await p.waitForSelector('#world[data-map="' + id + '"]')
  assert.equal(await p.title(), 'Breakline · ' + name)
  assert.equal(await p.getAttribute('#world', 'aria-label'), name + ' game')
  assert.equal(await p.textContent('#map-name'), name)
  assert.equal(await p.locator('#maps [aria-pressed=true]').getAttribute('data-map'), id)
  assert.deepEqual(
    (await p.locator('#angles button').allTextContents()).map((s) => s.replace(/^\d+\s+/, '')),
    viewsFor(id).map((v) => v.name),
  )
  if (!p.state) return
  await until(() => p.state.map === id)
  assert.deepEqual(
    p.state.players.map((q) => q.map),
    [id, id],
  )
  assert.deepEqual(p.state.armorSpot, armorSpots[id])
}

// Compare the real camera after a world draw, so a text change alone cannot pass.
async function camera(p, expected) {
  await p.waitForFunction(
    (view) =>
      ['x', 'y', 'z', 'yaw', 'pitch', 'fov'].every(
        (k) => view[k] === undefined || Math.abs(window.worldPose?.[k] - view[k]) < 1e-6,
      ),
    expected,
  )
}

async function choose(p, id) {
  await p.click('#maps [data-map="' + id + '"]')
  await checkMap(p, id)
  if (p.state) {
    assert.equal(p.state.phase, 'warmup')
    assert.equal(new URL(p.url()).search, '')
  } else {
    assert.equal(new URL(p.url()).searchParams.get('map'), id)
    await camera(p, overview(id))
  }
}

async function bookmark(page, index) {
  const view = viewsFor(page.state.map)[index]
  await page.click('#dev')
  await page.locator('#angles button').nth(index).click()
  await page.waitForSelector('#hud:visible')
  await camera(page, view)
  assert.ok((await page.textContent('#notice')).endsWith(view.name))
  // Compare the central portion of the actual WebGL frames before and after
  // collecting armor. Exclude the HUD and moving hands. Nothing is written.
  let changed
  if (page.state.map === 'mercato' && [2, 3].includes(index)) {
    changed = await page.evaluate((index) => {
      const world = document.getElementById('world')
      const canvas = document.createElement('canvas')
      canvas.width = world.width
      canvas.height = world.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(world, 0, 0)
      const { width, height } = canvas
      const pixels = ctx.getImageData(width * 0.38, 0, width * 0.24, height * 0.7).data
      const frames = (window.armorFrames ??= {})
      if (!frames[index]) {
        frames[index] = pixels
        return
      }
      let count = 0
      const before = frames[index]
      for (let i = 0; i < pixels.length; i += 4) {
        if (
          Math.abs(pixels[i] - before[i]) +
            Math.abs(pixels[i + 1] - before[i + 1]) +
            Math.abs(pixels[i + 2] - before[i + 2]) >
          30
        )
          count++
      }
      return count
    }, index)
  }
  await page.keyboard.press('Escape')
  await page.waitForSelector('#menu:visible')
  return changed
}

async function stop(page) {
  // Allow for commands queued while Chrome was drawing a slow frame.
  const self = () => page.state.players[page.seat]
  const last = page.command.seq
  await until(() => page.command.seq > last && page.command.k === 0)
  const released = page.command.seq
  await until(() => self().seq >= released && Math.hypot(self().vx, self().vz) < 0.01)
  return self()
}

async function walk(page, key, reached) {
  const self = () => page.state.players[page.seat]
  await page.keyboard.down(key)
  try {
    await until(() => reached(self()))
  } catch (error) {
    const { x, y, z } = self()
    throw Error(`Stuck at ${x}, ${y}, ${z} while holding ${key} for ${reached}`, { cause: error })
  } finally {
    await page.keyboard.up(key)
  }
  return stop(page)
}

// The clear lane between a stall and a pier is under a metre wide. Correct
// keyboard overshoot with short taps rather than assuming a fixed frame rate.
async function align(page, axis, target, tolerance, minus, plus) {
  let q = page.state.players[page.seat]
  for (let i = 0; i < 16; i++) {
    const error = q[axis] - target
    if (Math.abs(error) <= tolerance) return q
    await page.keyboard.press(error > 0 ? minus : plus)
    q = await stop(page)
  }
  throw Error(`Could not align ${axis}=${q[axis]} with ${target}`)
}

try {
  const host = await player(url)
  await host.waitForSelector('#maps:visible')
  await checkMap(host, 'spillway')
  await host.evaluate(async () => {
    await Promise.all([...document.querySelectorAll('#maps img')].map((i) => i.decode()))
    const { Scene } = await import('/three.js')
    const previous = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (this.fog && renderer.domElement.id === 'world') {
        const { x, y, z } = camera.position
        window.worldPose = {
          x,
          y,
          z,
          yaw: camera.rotation.y,
          pitch: camera.rotation.x,
          fov: camera.fov,
        }
      }
      previous.call(this, renderer, scene, camera, ...args)
    }
  })
  await host.check('#free-cursor')
  for (const id of cycle) await choose(host, id)
  assert.equal(host.state, undefined)
  await host.click('#action')
  await host.waitForSelector('#link:visible')
  await until(() => host.state?.phase === 'warmup')
  await checkMap(host, 'mercato')
  const invite = await host.inputValue('#link')
  assert.equal(new URL(invite).search, '')
  assert.ok(new URL(invite).hash.length > 1)
  assert.equal(invite, host.url())
  console.log('Home previews and Mercato room creation passed')

  for (const id of cycle) {
    await choose(host, id)
    for (const index of viewsFor(id).keys()) await bookmark(host, index)
  }
  console.log('Room map changes and all saved camera positions passed')

  await host.click('#action')
  await host.waitForSelector('#hud:visible')
  await walk(host, 'd', (q) => q.x >= 7)
  await walk(host, 'w', (q) => q.z <= 0.5)
  const landing = await align(host, 'z', 0, 0.6, 'w', 's')
  assert.equal(landing.y, maps.mercato.deck.top)
  const armored = await walk(host, 'a', (q) => q.armor > 0)
  assert.equal(armored.armor, host.state.config.damage * 2)
  assert.equal(host.state.armorSpot, null)
  await host.waitForSelector('#armor:visible')
  assert.equal(await host.textContent('#armor b'), String(armored.armor))
  await host.keyboard.press('Escape')
  const bridge = await bookmark(host, 2)
  const arcade = await bookmark(host, 3)
  console.log('Armor collected by walking, changed pixels on bridge and below', { bridge, arcade })
  assert.ok(bridge > 100 && arcade < 10)

  await host.click('#practice')
  await host.waitForSelector('#hud:visible')
  await until(() => host.state.practice?.mode === 'still')
  // The practice reset restores the pickup. Cross the same X/Z on the street
  // to make sure only the player on top of the bridge can collect it.
  await walk(host, 'd', (q) => q.x >= 1.6)
  await align(host, 'x', 1.85, 0.28, 'a', 'd')
  await walk(host, 'w', (q) => q.z <= 0.5)
  await align(host, 'z', 0, 0.5, 'w', 's')
  await walk(host, 'a', (q) => q.x <= 0.4)
  const below = await align(host, 'x', 0, 0.5, 'a', 'd')
  assert.ok(Math.hypot(below.x, below.z) < 0.88)
  assert.deepEqual([below.y, below.armor], [0, 0])
  assert.deepEqual(host.state.armorSpot, armorSpots.mercato)
  assert.ok(await host.isHidden('#armor'))
  console.log('Walking directly below the pickup leaves armor on the bridge')
  await host.keyboard.press('t')
  await until(() => host.state.practice.mode === 'moving')
  await host.keyboard.press('Escape')
  for (const id of cycle) {
    await choose(host, id)
    assert.equal(host.state.practice.mode, 'moving')
    assert.equal(host.state.practice.target.map, id)
    assert.equal(host.state.practice.target.z, maps[id].dummyZ)
    assert.equal(await host.inputValue('#link'), invite)
  }
  console.log('Practice preserved across all maps with the same invitation')

  const guest = await player(invite)
  const pages = [host, guest]
  const both = (check) => until(() => pages.every((p) => p.state && check(p.state)))
  await both((s) => s.phase === 'ready')
  assert.deepEqual(
    pages.map((p) => p.seat),
    [0, 1],
  )
  for (const p of pages) {
    await checkMap(p, 'mercato')
    assert.equal(p.url(), invite)
    assert.equal(p.state.practice, null)
    assert.ok(await p.isHidden('#maps'))
    assert.ok(await p.isHidden('#practice'))
  }
  assert.ok(!(await guest.isChecked('#free-cursor')))
  await guest.check('#free-cursor')
  await guest.click('#action')
  await host.bringToFront()
  await host.click('#action')
  await both((s) => s.phase === 'countdown')
  const looks = ['Surge', 'Ember']
  await Promise.all(
    pages.map(async (p, i) => {
      await p.waitForSelector('#round-picker .pick-clock:visible')
      assert.match(await p.textContent('#round-picker .eyebrow'), /Round 1\s*\/\s*Mercato/)
      await p.keyboard.press(i ? '1' : '5')
      assert.equal(await p.getAttribute('[data-pick][aria-pressed=true]', 'data-pick'), looks[i])
      await p.keyboard.press('Enter')
    }),
  )
  await both((s) => s.phase === 'live')
  for (const p of pages) {
    await p.waitForSelector('#hud:visible')
    assert.equal(await p.getAttribute('#world', 'data-look'), looks[p.seat])
    assert.deepEqual(
      p.state.appearance.map((a) => a.style),
      looks,
    )
  }
  await walk(host, 'w', (q) => q.z < 12.7)
  await guest.bringToFront()
  await walk(guest, 'w', (q) => q.z > -12.7)
  await both((s) => s.players[0].z < 12.7 && s.players[1].z > -12.7)
  console.log(
    'Query-free guest invitation, two Mercato loadouts and movement seen by both players passed',
  )
} finally {
  await done()
}
