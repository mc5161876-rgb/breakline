import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const p = await tab()
  await p.route('**/acoustic-check', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><input id="volume" value="70"><button id="mute"></button><output id="level"></output>',
    }),
  )
  await p.goto(url + '/acoustic-check')
  const results = await p.evaluate(async () => {
    const { createSound } = await import('/sound.js')
    const { matchSound } = await import('/match-sound.js')
    function offline() {
      const ctx = new OfflineAudioContext(2, 72000, 48000)
      Object.defineProperty(ctx, 'state', { value: 'running' })
      window.AudioContext = function () {
        return ctx
      }
      return ctx
    }
    // Capture the game graph after the same volume and peak control as live play.
    async function render(options = {}, name = 'shot', mute = false) {
      const ctx = offline()
      const sound = createSound()
      await sound.unlock()
      sound.play(name, { style: 'Ember', ...options })
      if (mute) sound.setVolume(0)
      const buffer = await ctx.startRendering()
      const a = buffer.getChannelData(0),
        b = buffer.getChannelData(1)
      let peak = 0,
        left = 0,
        right = 0,
        side = 0,
        late = 0,
        first = -1
      for (let i = 0; i < a.length; i++) {
        peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]))
        left += a[i] ** 2
        right += b[i] ** 2
        side += (a[i] - b[i]) ** 2
        if (first < 0 && Math.abs(a[i] - b[i]) > 0.0001) first = i / 48
        if (i > 4800) late += a[i] ** 2 + b[i] ** 2
      }
      return { peak, left, right, side, first, late }
    }
    const spaces = {}
    for (const space of ['spillway', 'mercato', 'arcade', 'highline'])
      spaces[space] = await render({ space })
    const wetMute = await render({ space: 'arcade' }, 'shot', true)
    const left = await render({ space: 'spillway', pan: -0.85, distance: 14 })
    const cues = {}
    for (const name of [
      'smoke',
      'flash',
      'molotov',
      'armor',
      'impact-stone',
      'impact-wood',
      'impact-steel',
    ])
      cues[name] = (await render({}, name)).peak

    const ambient = {}
    for (const space of ['spillway', 'mercato', 'arcade', 'highline']) {
      const ctx = offline(),
        sound = createSound()
      await sound.unlock()
      sound.setAmbience(space)
      const output = await ctx.startRendering()
      const channel = output.getChannelData(0)
      ambient[space] = Math.sqrt(channel.reduce((sum, x) => sum + x * x, 0) / channel.length)
    }

    // A real matchSound adapter, driven by synthetic snapshots. Count only
    // starts and room responses to check that repeats never stack playback.
    const ctx = offline()
    const starts = [],
      loops = [],
      rooms = []
    const createRoom = ctx.createConvolver.bind(ctx)
    ctx.createConvolver = () => {
      const node = createRoom()
      rooms.push(node)
      return node
    }
    const createSource = ctx.createBufferSource.bind(ctx)
    ctx.createBufferSource = () => {
      const node = createSource()
      node.start = () => (node.loop ? loops.push('start') : starts.push(node.buffer))
      node.stop = () => {
        if (node.loop) loops.push('stop')
      }
      return node
    }
    const hud = document.createElement('div')
    hud.id = 'hud'
    hud.hidden = true
    document.body.append(hud)
    const audio = matchSound()
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    const player = {
      hp: 100,
      armor: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      gait: 0,
      vx: 0,
      vz: 0,
      on: true,
      shot: 0,
    }
    const field = { owner: 0, kind: 'smoke', x: 1, y: 0, z: 1, age: 0, active: true }
    let old
    function send(effects, epoch = 1) {
      const frame = {
        epoch,
        phase: 'warmup',
        map: 'mercato',
        effects,
        players: [{ ...player }],
        online: [true],
      }
      audio.update(frame, old, 0)
      audio.update(frame, frame, 0)
      old = frame
    }
    send([])
    send([{ ...field, active: false }])
    send([field])
    send([{ ...field, age: 3 }])
    send([{ ...field, age: 6 }, field])
    send([field], 2)
    const activations = starts.length
    player.y = 3.35
    player.armor = 50
    send([], 2)
    const picked = starts.length - activations
    for (let shot = 1; shot <= 8; shot++) {
      player.shot = shot
      send([], 2)
    }
    const variations = new Set(starts.slice(-8)).size
    const before = starts.length
    for (const material of ['stone', 'wood', 'steel', 'absent']) audio.impact(material, field)
    document.querySelector('#mute').click()
    audio.impact('stone', field)
    const contacts = starts.length - before
    hud.hidden = false
    await Promise.resolve()
    const mutedLoop = loops.length
    document.querySelector('#mute').click()
    send([], 2)
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('focus'))
    hud.hidden = true
    await Promise.resolve()
    return {
      spaces,
      ambient,
      loops,
      mutedLoop,
      wetMute,
      left,
      cues,
      activations,
      picked,
      variations,
      contacts,
      rooms: rooms.map((r) => r.buffer.duration),
    }
  })
  const followed = await p.evaluate(async () => {
    const { matchSound } = await import('/match-sound.js')
    const cues = []
    const mixer = matchSound({
      setVolume() {},
      prepare() {},
      setAmbience() {},
      cancelInspect() {},
      unlock() {},
      now: () => 0,
      play: (name, options) => cues.push([name, options?.pan, options?.distance]),
    })
    const person = (x, hp = 100) => ({
      x,
      y: 0,
      z: 13,
      yaw: 0,
      hp,
      armor: 0,
      on: true,
      gait: 0,
      shot: 0,
      swing: 0,
    })
    const state = {
      epoch: 2,
      map: 'mercato',
      mode: 'elimination',
      phase: 'live',
      teamSize: 2,
      online: [true, true, true, true],
      players: [person(6, 0), person(1), person(-2), person(-4)],
    }
    const next = structuredClone(state)
    next.players[1].shot = 1
    Object.assign(next.players[2], { hp: 74, bladeHits: 1, swing: 37 })
    mixer.update(next, state, 0, 2)
    const down = structuredClone(next)
    down.players[3].hp = 0
    mixer.update(down, next, 0, 2)
    const revived = structuredClone(state)
    revived.players[0].hp = 100
    const shooting = structuredClone(revived)
    shooting.players[1].shot = 1
    mixer.update(shooting, revived, 0, 2)
    return cues
  })
  // Direction flips as the listener moves from the teammate back to spawn.
  // The watched teammate's swing is heard once without personal hit or hurt cues.
  assert.deepEqual(
    followed.map(([name]) => name),
    ['shot', 'swing', 'fall', 'land', 'shot'],
  )
  assert(followed[0][1] > 0.8 && followed[0][2] === 3)
  assert.equal(followed[1][1], undefined)
  assert(followed[2][1] < -0.8 && followed[2][2] === 2)
  assert(followed[4][1] < -0.8 && followed[4][2] === 5)
  for (const [space, ms] of Object.entries({
    spillway: 32,
    mercato: 18,
    arcade: 9,
    highline: 79,
  })) {
    const r = results.spaces[space]
    assert(
      r.side > 1 && Math.abs(r.first - ms) < 1 && r.peak < 0.53,
      space + ' ' + JSON.stringify(r),
    )
  }
  for (const [space, rms] of Object.entries(results.ambient))
    assert(rms > 0.0003 && rms < 0.0045, space + ' ambient ' + rms)
  assert(results.ambient.arcade < results.ambient.mercato * 0.5)
  assert.equal(results.mutedLoop, 0)
  assert.deepEqual(results.loops, ['start', 'stop', 'start', 'stop'])
  assert(results.wetMute.late < 1e-9)
  assert(results.left.left > 4 * results.left.right)
  for (const [name, peak] of Object.entries(results.cues))
    assert(peak > 0.02 && peak < 0.52, name + ' ' + peak)
  assert.equal(results.activations, 2)
  assert.equal(results.picked, 1)
  assert.equal(results.variations, 4)
  assert.equal(results.contacts, 3)
  assert.equal(results.rooms.length, 2)
  assert(results.rooms[0] > results.rooms[1])
  console.log(
    'Verified stereo decay in all four spaces, directional mix, focus and menu ambience fades, mute, duplicate snapshots, armor, seven new cues and variation reuse.',
  )
} finally {
  await done()
}
