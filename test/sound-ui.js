import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const p = await tab()
  await p.route(url + '/audio-check', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><button>Enable effects</button>',
    }),
  )
  await p.goto(url + '/audio-check')
  // Tap the real output on a button gesture. Playwright runs Chromium with speakers muted.
  await p.evaluate(async () => {
    const { createSound } = await import('/sound.js')
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        window.probe = this.context.createAnalyser()
        connect.call(this, probe)
      }
      return connect.call(this, target, ...args)
    }
    const s = createSound()
    s.play('shot')
    window.peak = () => {
      const frame = new Float32Array(probe.fftSize)
      probe.getFloatTimeDomainData(frame)
      return Math.max(...frame.map(Math.abs))
    }
    document.querySelector('button').onclick = async () => {
      if (await s.unlock()) {
        s.play('win')
        window.mute = () => s.setVolume(0)
      }
    }
  })
  assert.equal(await p.evaluate(() => !!window.probe), false)
  await p.click('button')
  await p.waitForFunction(() => window.mute && peak() > 0.02, null, { timeout: 3000 })
  await p.evaluate(() => mute())
  await p.waitForFunction(() => peak() < 0.0001, null, { timeout: 500 })
  await p.evaluate(() => probe.context.close())
  console.log('Gesture unlock, audible Web Audio signal and mute during playback verified')

  await p.reload()
  const steps = await p.evaluate(async () => {
    const { matchSound } = await import('/match-sound.js')
    document.body.innerHTML =
      '<input id="volume" value="70"><button id="mute"></button><output id="level"></output>'
    const context = new OfflineAudioContext(2, 48000, 48000)
    Object.defineProperty(context, 'state', { value: 'running' })
    window.AudioContext = function () {
      return context
    }
    const played = []
    let frame = 0,
      pan
    const panner = context.createStereoPanner.bind(context)
    context.createStereoPanner = () => (pan = panner())
    AudioBufferSourceNode.prototype.start = function () {
      played.push({ frame, buffer: this.buffer, pan: pan.pan.value })
    }
    if (!(await (await import('/footsteps.js')).footstepsReady)) throw Error('Missing contact bank')
    const sound = matchSound()
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    let state
    const player = { hp: 100, on: true, x: 0, z: 0, vx: 0, vz: 0, gait: 0, yaw: 0 }
    function push(next) {
      frame++
      sound.update(next, state, 0)
      sound.update(next, next, 0)
      state = next
    }
    function move(delta, phase, options = {}) {
      player.x += delta
      Object.assign(
        player,
        { gait: phase * Math.PI, vx: delta * 30, vy: 0, on: true, walk: false },
        options,
      )
      push({ online: [true], players: [{ ...player }] })
    }
    const count = (fn) => {
      const before = played.length
      fn()
      return played.length - before
    }
    const idle = count(() => {
      for (let i = 0; i < 15; i++) move(0, 0, { yaw: i * 0.2 })
    })
    // Synthetic 30 Hz snapshots. Make phase and speed independent to
    // catch a second, distance-based timer drifting away from the rig.
    function send(frames, speed, from, ticks, walk = false) {
      const before = played.length,
        start = frame
      for (let i = 1; i <= frames; i++) move(speed / 30, from + i / ticks, { walk })
      const run = played.slice(before)
      const energy = run.map(({ buffer }) => {
        const samples = buffer.getChannelData(0)
        return Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / buffer.sampleRate)
      })
      return {
        frames: run.map((x) => x.frame - start),
        feet: run.map((x) => Math.sign(x.pan)),
        level: energy.reduce((a, b) => a + b, 0) / run.length,
        variations: new Set(run.map((x) => x.buffer)).size,
        smooth: run.every(({ buffer }) => {
          const data = buffer.getChannelData(0)
          return data[0] === 0 && data.at(-1) === 0 && data.every(Number.isFinite)
        }),
      }
    }
    const run = send(89, 5.6, 0, 9)
    const fast = send(84, 6.72, 89 / 9, 7)
    const walk = send(135, 2.52, 12 + 89 / 9, 15, true)
    const jump = count(() => move(0.12, 30 + 8 / 9, { on: false, vy: 4 }))
    const air = count(() => {
      for (let i = 0; i < 10; i++) move(0.12, 30 + 8 / 9, { on: false })
    })
    const landing = count(() => {
      move(0.1, 30 + 8 / 9)
      move(0.1, 31.02)
      move(0.11, 31.1)
    })
    const wall = count(() => {
      for (let i = 0; i < 12; i++) move(0, 31.1 + i * 0.19, { vx: 5.6 })
      move(0, 0)
      move(4.5, 1)
    })
    const pivots = count(() => {
      for (let i = 0; i < 40; i++) move(i % 2 ? 0.001 : -0.001, 1.1 + i * 0.005, { yaw: i * 0.91 })
    })
    // The bot occupies the second seat. Its sounds must remain spatial
    // just like the human opponent and the separate practice target.
    const rival = { ...player, x: player.x - 3, gait: 0.93 * Math.PI }
    const duel = (challenge = false) => ({
      players: [{ ...player, yaw: 0 }, { ...rival }],
      online: [true, true],
      challenge,
    })
    state = undefined
    push(duel())
    function stride(challenge) {
      rival.gait += Math.PI
      rival.x += 0.12
      push(duel(challenge))
    }
    const opponents = count(() => {
      stride(false)
      stride(true)
    })
    const opponentPans = played.slice(-2).map((x) => x.pan)
    const dummy = count(() => {
      const training = (walk) => ({
        players: [{ ...player, yaw: 0 }],
        online: [true],
        practice: { target: { ...rival, walk } },
      })
      push(training(true))
      const before = played.length
      rival.gait += 0.25 * Math.PI
      rival.x += 0.07
      push(training(true))
      if (played.length !== before) throw Error('A walking target leaked a footstep')
      rival.gait += Math.PI
      rival.x += 0.16
      push(training(false))
    })
    return {
      idle,
      run,
      fast,
      walk,
      jump,
      air,
      landing,
      wall,
      pivots,
      opponents,
      opponentPans,
      dummy,
    }
  })
  assert.equal(steps.idle + steps.air + steps.wall + steps.pivots, 0)
  assert.equal(steps.jump, 1)
  assert.equal(steps.landing, 1)
  assert.deepEqual(steps.run.frames, [1, 9, 18, 27, 36, 45, 54, 63, 72, 81])
  assert.deepEqual(steps.fast.frames, [1, 8, 15, 22, 29, 36, 43, 50, 57, 64, 71, 78])
  assert.deepEqual(steps.walk.frames, [2, 17, 32, 47, 62, 77, 92, 107, 122])
  for (const series of [steps.run, steps.fast, steps.walk]) {
    assert(series.smooth)
    assert.equal(series.variations, series.frames.length)
    assert.deepEqual(
      series.feet,
      series.feet.map((_, i) => (i % 2 ? -1 : 1)),
    )
  }
  assert(steps.walk.level < steps.run.level * 0.42 && steps.walk.level > steps.run.level * 0.29)
  assert.equal(steps.opponents, 2)
  assert(steps.opponentPans.every((pan) => pan < -0.5))
  assert.equal(steps.dummy, 1)
  console.log(
    'Verified planted feet, softer Shift movement, human, bot and dummy cues, single landings and silent pivots.',
  )
  await p.reload()
  const reloads = await p.evaluate(async () => {
    const { createSound } = await import('/sound.js')
    const { handlingSounds } = await import('/match-sound.js')
    const { drawTiming } = await import('/draw-timing.js')
    const { duelDefaults, reloadTicks, reloadOverlap, reloadSpeed } = await import('/duel.js')
    const { dt } = await import('/arena.js')
    const rate = 48000
    async function render(style, empty, interrupt = false) {
      const ctx = new OfflineAudioContext(1, 3 * rate, rate)
      const mix = createSound(ctx)
      await mix.unlock()
      const handling = handlingSounds(mix.play)
      const ticks = reloadTicks(duelDefaults, style, empty)
      const start = empty ? 0 : 2
      const p = {
        ammo: style === 'Spas' ? 7 : start,
        reloadStartAmmo: start,
        reload: ticks,
        reloadTotal: ticks,
      }
      handling(0, p, { reload: 0 }, { style })
      if (interrupt) handling(0, { ...p, knife: true }, p, { style }, 0.4)
      return (await ctx.startRendering()).getChannelData(0)
    }
    const results = []
    for (const [style, [, seat]] of Object.entries(drawTiming)) {
      const full = await render(style, true)
      const partial = await render(style, false)
      const base = reloadTicks(duelDefaults, style) * dt
      const action = ['Cove', 'Deagle'].includes(style)
        ? base * 0.78
        : base + (seat / reloadSpeed - reloadOverlap(style)) / 1000
      let common = 0,
        early = 0,
        extra = 0
      for (let i = 0; i < full.length; i++) {
        const seconds = i / rate
        const delta = Math.abs(full[i] - partial[i])
        if (seconds < base * 0.7) {
          common = Math.max(common, Math.abs(partial[i]))
          early = Math.max(early, delta)
        }
        if (Math.abs(seconds - action) < 0.025) extra = Math.max(extra, delta)
      }
      results.push({ style, common, early, extra })
    }
    const stopped = await render('Ember', true, true)
    if (stopped.some((x, i) => i > rate * 0.5 && Math.abs(x) > 0.001))
      throw Error('Reload continued after holstering')
    return results
  })
  assert.equal(reloads.length, 10)
  for (const { style, common, early, extra } of reloads) {
    assert(common > 0.04, style + ' missed magazine or shell')
    assert(early < 0.0001, style + ' early action ' + early)
    assert(extra > 0.04, style + ' missing empty action ' + extra)
  }
  console.log('Compared partial and empty reloads on all ten guns through Web Audio.')
  const results = await p.evaluate(async () => {
    const { createSound } = await import('/sound.js')
    // Render every cue through the browser's audio graph without relying on wall-clock timing.
    async function measure(name, options, volume = 1, amount = 1) {
      const ctx = new OfflineAudioContext(2, 48000, 48000)
      window.AudioContext = function () {
        // Offline contexts accept scheduling immediately and run on startRendering().
        Object.defineProperty(ctx, 'state', { value: 'running' })
        return ctx
      }
      const sound = createSound()
      sound.setVolume(volume)
      if (!(await sound.unlock())) throw Error('Offline graph initialization failed')
      for (let i = 0; i < amount; i++) sound.play(name, options)
      const output = await ctx.startRendering()
      const peaks = [0, 1].map((i) => {
        const data = output.getChannelData(i)
        let peak = 0
        for (const value of data) peak = Math.max(peak, Math.abs(value))
        return peak
      })
      return peaks
    }
    const cues = {}
    for (const name of [
      'cycle',
      'reload',
      'knife',
      'swing',
      'splash',
      'breach',
      'shatter',
      'spin',
      'equip',
      'step',
      'jump',
      'land',
      'hit',
      'headshot',
      'hurt',
      'win',
      'loss',
      'start',
    ])
      cues[name] = await measure(name)
    for (const style of ['Ember', 'Delta', 'Ridge', 'Quarry', 'Surge', 'Cove', 'Swift']) {
      cues[style] = await measure('shot', { style })
      cues[style + 'Soft'] = await measure('shot', { style, suppressed: true })
    }
    const inspection = {}
    const { blades } = await import('/blade-catalog.js')
    for (const id of ['inspectGun', 'inspectHandgun', ...blades.map((b) => b.cue)]) {
      const [peak] = await measure(id)
      const [repeat] = await measure(id, {}, 1, 12)
      inspection[id] = { peak, repeat }
    }
    const left = await measure('shot', { pan: -1 })
    const right = await measure('step', { pan: 1, gain: 0.7 })
    const quiet = await measure('win', { gain: 0.3 })
    const muted = await measure('shot', {}, 0)
    const overlap = await measure('shot', {}, 1, 16)
    window.AudioContext = undefined
    const fallback = createSound()
    const unavailable = await fallback.unlock()
    fallback.setVolume(0.8)
    fallback.play('shot')
    window.AudioContext = function () {
      throw new Error('Audio denied')
    }
    const denied = await fallback.unlock()
    fallback.play('win')
    return { cues, inspection, left, right, quiet, muted, overlap, unavailable, denied }
  })
  const { cues, left, right, quiet, muted, overlap, unavailable, denied } = results
  for (const [name, { peak, repeat }] of Object.entries(results.inspection)) {
    assert(peak > 0.003 && peak < cues.equip[0] * 0.22, name + ' peak ' + peak)
    assert(repeat > 0.003 && repeat < cues.equip[0] * 0.22, name + ' retrigger peak ' + repeat)
    console.log(
      name,
      (20 * Math.log10(peak / cues.equip[0])).toFixed(1),
      'dB peak relative to equip',
    )
  }
  for (const [name, [a, b]] of Object.entries(cues)) {
    assert(a > 0.025 && a < 0.8, name + ' peak ' + a)
    assert(Math.abs(a - b) < 0.0001, name + ' centered')
    if (cues[name + 'Soft']) assert(cues[name + 'Soft'][0] < a, name + ' quieter variant')
  }
  assert(left[0] > 0.1 && left[1] === 0)
  assert(right[1] > 0.02 && right[0] < 0.0001)
  assert(Math.abs(quiet[0] / cues.win[0] - 0.3) < 0.02)
  assert.deepEqual(muted, [0, 0])
  assert(overlap[0] > 0.4 && overlap[0] < 0.8)
  assert.equal(unavailable, false)
  assert.equal(denied, false)
  console.log(
    'Validated',
    Object.keys(cues).length,
    'cues, stereo, gain, mute, overlapping effects and unavailable audio',
  )
} finally {
  await done()
}
